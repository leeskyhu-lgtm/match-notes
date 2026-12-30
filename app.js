const el = id => document.getElementById(id)
const keys = ['home','draw','away']
const percent = n => (100*n).toFixed(1)+'%'
let report
function add(parent,tag,value,cls){
  const node=document.createElement(tag)
  if(cls) node.className=cls
  node.textContent=value??''
  parent.append(node)
  return node
}
function render(){
  const root=el('cards')
  root.replaceChildren()
  const term=el('query').value.trim().toLowerCase()
  for(const p of report.predictions){
    const m=p.match
    if(![m.home,m.away,m.league,m.match_no].join(' ').toLowerCase().includes(term)) continue
    const card=add(root,'article')
    card.dataset.match=m.id||[m.home,m.away,m.kickoff_at].join('|')
    const head=add(card,'div','','row')
    add(head,'small',[m.league,m.match_no].join(' · '))
    const time=new Date(m.kickoff_at)
    add(head,'small',m.kickoff_at && isFinite(time)?time.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'时间待定')
    const teams=add(card,'p','','row')
    add(teams,'b',m.home)
    add(teams,'em','VS')
    add(teams,'b',m.away)
    const bar=add(card,'div','','bar')
    const labels=add(card,'div','','row')
    keys.forEach((key,j)=>{
      const v=p.final_probs[key]
      add(bar,'i').style.flex=String(v)
      add(labels,'span',['主胜 ','平局 ','客胜 '][j]+percent(v))
    })
    const more=add(card,'details')
    add(more,'summary','比分预测与赛事分析')
    const scores=Array.isArray(p.top_scores)?p.top_scores.slice(0,3):[]
    for(const s of scores) if(s && Number.isFinite(s.probability)) add(more,'p',s.home_goals+' : '+s.away_goals+'　'+percent(s.probability))
    if([p.expected_home_goals,p.expected_away_goals].every(Number.isFinite))
      add(more,'p','预期进球（主 / 客）　'+p.expected_home_goals.toFixed(2)+' / '+p.expected_away_goals.toFixed(2))
    add(more,'p',p.decision_reason)
    if(Array.isArray(p.warnings)) add(more,'small',p.warnings.join(' · '))
  }
  if(!root.childElementCount) add(root,'p','暂无符合条件的比赛。')
}
let serial=0, localMode=false, lastRaw='', busy=false, tag=''
function showDateStatus(){
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
  const day=report?.business_date
  el('freshness').textContent=!day?'':day<today?'历史报告 · 暂未加载今日赛程（北京时间 '+today+'）':
    day>today?'后续销售日赛程 · 非今日比赛':'今日赛程（北京时间）'
}
function applyReport(raw,file){
  const data=JSON.parse(raw)
  if(!Array.isArray(data.predictions)||!data.predictions.every(p=>p?.match?.home && p.match.away && keys.every(k=>{
    const v=p.final_probs?.[k]
    return Number.isFinite(v)&&v>=0&&v<=1
  }))) throw Error()
  const opened=new Set([...el('cards').querySelectorAll('details[open]')].map(d=>d.parentElement.dataset.match))
  report=data
  showDateStatus()
  localMode=file
  lastRaw=raw
  el('date').textContent=(data.business_date||'赛事报告')+' · '+data.predictions.length+' 场比赛'
  render()
  for(const card of el('cards').querySelectorAll('article')){
    if(opened.has(card.dataset.match))card.querySelector('details').open=true
  }
}
async function importReport(source){
  const request=++serial
  busy=false
  try{
    const raw=await source()
    if(request!==serial)return
    applyReport(raw,true)
    tag=''
    el('status').textContent='本地报告 · 点击“刷新数据”恢复自动同步'
    try{localStorage.setItem('import',raw)}
    catch{el('status').textContent+=' · 保存失败'}
  }catch{
    if(request===serial)el('status').textContent='导入失败，请选择 prediction_日期.json 文件。'
  }
}
async function refresh(manual=false){
  if(busy||(!manual&&localMode))return
  busy=true
  const request=++serial
  try{
    const res=await fetch('report.json',{cache:'no-store',signal:AbortSignal.timeout(15000),
      headers:tag&&!manual?{'If-None-Match':tag}:{}})
    if(!res.ok&&res.status!==304)throw Error()
    const raw=res.status===304?lastRaw:await res.text()
    if(request!==serial)return
    const offline=res.headers.get('X-Offline')==='1'
    if(offline&&localMode)throw Error()
    if(localMode||lastRaw!==raw||!report)applyReport(raw,false)
    if(res.ok)tag=res.headers.get('ETag')||''
    el('status').textContent=offline?'离线缓存 · 联网后自动同步':
      '自动同步 · 上次检查 '+new Date().toLocaleTimeString('zh-CN',{hour12:false})
    try{localStorage.removeItem('import')}catch{}
  }catch{
    if(request===serial)el('status').textContent=localMode?'刷新失败 · 继续查看本地报告':
      '同步失败 · 60 秒后重试'
  }finally{if(request===serial)busy=false}
}
el('reload').onclick=()=>refresh(true)
el('query').oninput=()=>report&&render()
el('file').onchange=e=>{
  const f=e.target.files[0]
  if(f)importReport(()=>f.text())
  e.target.value=''
}
let saved
try{saved=localStorage.getItem('import')}catch{}
if(saved)importReport(()=>saved)
else refresh()
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
const release=3
async function sync(){
  if(document.hidden)return
  showDateStatus()
  refresh()
  try{
    const res=await fetch('app.webmanifest',{cache:'no-store'})
    const next=(await res.json()).release
    if(next>release && sessionStorage.getItem('updated')!==String(next)){
      sessionStorage.setItem('updated',String(next))
      location.reload()
    }
  }catch{}
}
setInterval(sync,60000)
document.addEventListener('visibilitychange',sync)
window.addEventListener('online',sync)
window.addEventListener('pageshow',e=>{if(e.persisted)sync()})

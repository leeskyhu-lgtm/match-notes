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
let selected='',onlySignal=false,book=''
const colors=['#59acff','#ffcc59','#ff7179'], names=['主胜','平局','客胜'],legs=['h','d','a']
const num=v=>Number.isFinite(v)?v.toFixed(2):'—'
const sign=v=>Number.isFinite(v)?(v>0?'+':'')+(v*100).toFixed(1)+'pp':'—'
const time=t=>new Date(t).toISOString().slice(11,16)
function group(parent,title){
 const box=add(parent,'section')
 box.id=title.split(' ')[0].split('　')[0]
 add(box,'h3',title)
 return box
}
function table(parent,headers){
 const t=add(add(parent,'div','','scroll'),'table')
 const row=add(add(t,'thead'),'tr')
 headers.forEach(k=>add(row,'th',k))
 return add(t,'tbody')
}
function metrics(parent,values,labels,notes=[]){
 const r=add(parent,'div','','row')
 values.forEach((v,j)=>{
  const cell=add(r,'div','','metric')
  add(cell,'small',labels[j])
  add(cell,'b',v).style.color=colors[j]
  if(notes[j])add(cell,'small',notes[j])
 })
}
function chart(parent,m){
 const box=add(group(parent,'欧赔走势'),'div','','pad')
 const top=add(box,'div','','row')
 const label=add(top,'small')
 const menu=add(top,'select')
 menu.setAttribute('aria-label','选择赔率来源')
 const choices=[{name:'市场中位',pts:m.med},...(m.comps||[])]
 choices.forEach(c=>{add(menu,'option',c.name).value=c.name})
 menu.value=choices.some(c=>c.name===book)?book:choices[0].name
 const body=add(box,'div')
 function draw(){
  body.replaceChildren()
  const points=choices.find(c=>c.name===menu.value).pts
  label.textContent=points.length+' 个观测点 · 初盘 / 即时'
  const last=points.at(-1)
  const values=points.flatMap(p=>legs.map(k=>p[k])).filter(Number.isFinite)
  const lo=Math.max(0,Math.min(...values)-.18),hi=Math.max(...values)+.18
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 370 168');svg.setAttribute('class','chart')
  svg.setAttribute('aria-label','主胜、平局、客胜赔率走势')
  function shape(type,attrs,txt=''){
    const n=document.createElementNS(svg.namespaceURI,type)
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
    n.textContent=txt;svg.append(n);return n
  }
  const x=i=>38+310*i/Math.max(1,points.length-1),y=v=>12+121*(hi-v)/(hi-lo)
  for(let i=0;i<5;i++){
    const v=lo+(hi-lo)*i/4
    shape('line',{x1:38,x2:348,y1:y(v),y2:y(v),stroke:'#2b3649'})
    shape('text',{x:1,y:y(v)+4,fill:'#9baec8','font-size':11},num(v))
  }
  legs.forEach((key,j)=>{
    shape('polyline',{points:points.map((p,i)=>x(i)+','+y(p[key])).join(' '),fill:'none',stroke:colors[j],'stroke-width':2.1})
    points.forEach((p,i)=>shape('circle',{cx:x(i),cy:y(p[key]),r:points.length>15?1.6:3,fill:colors[j]}))
  })
  shape('text',{x:36,y:157,fill:'#a6b6cc','font-size':12},points[0].opening?'初盘':time(points[0].t))
  shape('text',{x:348,y:157,fill:'#a6b6cc','font-size':12,'text-anchor':'end'},time(last.t))
  body.append(svg)
  const cursor=shape('line',{x1:348,x2:348,y1:6,y2:140,stroke:'#9baec8','stroke-dasharray':'3 4'})
  const info=add(body,'div')
  function inspect(i){
   const p=points[i];cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i))
   info.replaceChildren()
   metrics(info,legs.map(k=>num(p[k])),names,legs.map(k=>'初 '+num(points[0][k])))
   label.textContent=(p.opening?'初盘':time(p.t))+' · '+points.length+' 个观测点'
  }
  inspect(points.length-1)
  svg.onpointermove=svg.onpointerdown=e=>{
   const rect=svg.getBoundingClientRect()
   inspect(Math.max(0,Math.min(points.length-1,Math.round(((e.clientX-rect.left)*370/rect.width-38)/310*(points.length-1)))))
  }
 }
 menu.onchange=()=>{book=menu.value;draw()}
 draw()
}
function markets(parent,list,ou){
 const box=group(parent,(ou?'大小球':'亚盘 · 让球')+'　'+list.length+' 家')
 if(!list.length){add(box,'div','暂无盘口','pad');return}
 const t=table(box,['公司','初盘','即时','走势'])
 for(const a of list){
  const tr=add(t,'tr')
  add(tr,'td',a.name)
  const k=ou?'big':'home',k2=ou?'small':'away'
  for(const suffix of ['0','']){
   const td=add(tr,'td',a['line'+suffix])
   add(td,'small',num(a[k+suffix])+' / '+num(a[k2+suffix]))
  }
  const delta=ou?a.line-a.line0:Math.abs(a.line)-Math.abs(a.line0)
  const td=add(tr,'td',delta>0?'升盘':delta<0?'降盘':'盘不变',delta>0?'up':delta<0?'down':'')
  add(td,'small',(ou?'大':'主')+(a[k]>a[k+'0']?'升水':a[k]<a[k+'0']?'降水':'水不变'))
 }
 add(box,'small',ou?'　水位顺序为大 / 小':'　正数为主让 · 水位顺序为主 / 客')
}
function detail({p,r,m}){
 const d=el('detail');d.replaceChildren()
 const hero=add(d,'div','','hero')
 const row=add(hero,'div','','row')
 add(row,'small',[m.match_no,m.league,m.kick].join(' · '))
 add(row,'small',r?.updated_at?'盘口 '+new Date(r.updated_at).toLocaleTimeString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'}).slice(0,5):'赛程','gold')
 const teams=add(hero,'div','','teams')
 add(teams,'b',m.home);add(teams,'span',Number.isInteger(r?.sh)?r.sh+' : '+r.sa:'VS');add(teams,'b',m.away)
 if(p){
  metrics(hero,keys.map(k=>percent(p.final_probs[k])),['主胜预测','平局预测','客胜预测'])
  const bar=add(hero,'div','','bar')
  keys.forEach((k,j)=>{const item=add(bar,'i');item.style.flex=String(p.final_probs[k]);item.style.background=colors[j]})
 }else add(hero,'small','本场仅有市场数据，暂无模型预测。')
 if(r?.med?.length){
  const links=add(d,'div','','jump')
  for(const target of ['欧赔走势','盘面信号','异动事件','亚盘','大小球',...(p?['模型分析']:[])]){
   add(links,'a',target).href='#'+target
  }
 }
 const grid=add(d,'div','','layout'),left=add(grid,'div','','stack'),right=add(grid,'div','','stack markets')
 if(r?.med?.length){
  chart(left,r)
  const sc=add(group(left,'盘面信号'),'div','','pad')
  add(sc,'strong',r.sig||'无盘面信号','gold')
  add(sc,'p','市场中位 · '+r.comps.length+' 家欧赔 · '+r.ah.length+' 家让球 · '+r.ou.length+' 家大小球')
  for(const s of r.readme||[])add(sc,'p',s)
  const a=r.plan
  if(a){
   const plan=add(group(left,'当前企划剧本 · 阶段 1'),'div','','pad')
   add(plan,'strong',a.script,'gold')
   const chips=add(plan,'div','','chips')
   for(const s of ['进球上限 '+a.goal_cap,'xG 主×'+a.mult[0]+' / 客×'+a.mult[1],'置信 '+a.confidence])add(chips,'span',s)
   if(a.ah_books)add(plan,'p','外盘看衰主队 '+Math.round(a.anti_home_ratio*100)+'% · '+a.ah_books+' 家')
   if(a.ou_books)add(plan,'p',a.ou_euro+' · '+({UNDER:'偏小球',OVER:'偏大球'}[a.ou_bias]||'方向不明'))
   if(a.dp)add(plan,'p','去水概率变化（主 / 平 / 客） '+keys.map(k=>sign(a.dp[k])).join(' / '))
   for(const s of a.notes||[])add(plan,'p',s)
  }
  const ev=group(left,'异动事件 · '+r.events.length+' 条')
  if(!r.events.length)add(ev,'div','暂无异动','pad')
  else{
   const t=table(ev,['时间','公司','方向','赔率变化'])
   for(const e of [...r.events].reverse()){
    const tr=add(t,'tr')
    add(tr,'td',time(e.t));add(tr,'td',e.book)
    add(tr,'td',e.kind+' '+names[legs.indexOf(e.leg)],e.up?'up':'down')
    add(tr,'td',num(e.from)+' → '+num(e.to),e.up?'up':'down')
   }
  }
 }else add(left,'div','暂无欧赔走势，等待下一次采集。','pad')
 if(r){markets(right,r.ah||[],false);markets(right,r.ou||[],true)}
 if(p){
  const box=add(group(left,'模型分析 · 比分预测'),'div','','pad')
  const scores=(p.top_scores||[]).slice(0,3)
  metrics(box,scores.map(s=>s.home_goals+' : '+s.away_goals),scores.map(s=>percent(s.probability)))
  add(box,'p','预期进球（主 / 客） '+num(p.expected_home_goals)+' / '+num(p.expected_away_goals))
  add(box,'p',p.decision_reason)
  if(Array.isArray(p.warnings))add(box,'small',p.warnings.join(' · '))
 }
}
function render(){
 const root=el('cards'),scroll=root.scrollLeft
 root.replaceChildren()
 const term=el('query').value.trim().toLowerCase()
 const rows=report.predictions.map(p=>{
  const m=p.match
  const t=new Date(m.kickoff_at)
  const kick=isFinite(t)?new Date(+t+28800000).toISOString().slice(5,16).replace('T',' '):'时间待定'
  return {p,m:{...m,kick},key:m.match_no+'|'+kick}
 })
 for(const r of report.radar||[]){
  const key=r.jc+'|'+r.kickoff
  let row=rows.find(o=>o.key===key)
  if(!row){row={key,m:{match_no:r.jc,league:r.league,kick:r.kickoff,home:r.home,away:r.away}};rows.push(row)}
  row.r=r
 }
 el('date').textContent=report.business_date+' · '+rows.length+' 场'
 const list=rows.filter(({m,r})=>(!onlySignal||r?.sig)&&[m.home,m.away,m.league,m.match_no,r?.home,r?.away].join(' ').toLowerCase().includes(term))
 const picked=list.find(o=>o.key===selected)||list[0]
 for(const item of list){
  const {m,r}=item
  const button=add(add(root,'article'),'button','',item===picked?'active':'')
  add(button,'small',m.match_no+' · '+m.league+'　'+m.kick.slice(-5))
  add(button,'b',m.home+' vs '+m.away)
  add(button,'small',r?.med?.length?(r.sig?.split('（')[0]||'无信号')+' · '+r.events.length+' 异动':'暂无盘口',r?.sig?'gold':'')
  button.onclick=()=>{selected=item.key;book='';render()}
 }
 root.scrollLeft=scroll
 if(picked){selected=picked.key;detail(picked)}
 else el('detail').textContent='没有符合条件的比赛，请调整搜索或取消筛选。'
}
el('filter').onclick=()=>{onlySignal=!onlySignal;el('filter').className=onlySignal?'active':'';if(report)render()}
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
  if(Array.isArray(data.radar))data.radar=data.radar.filter(m=>m?.jc&&typeof m.kickoff==='string'&&(!m.med?.length||
    [m.comps,m.events,m.ah,m.ou].every(Array.isArray)))
  else data.radar=[]
  report=data
  showDateStatus()
  localMode=file
  lastRaw=raw
  render()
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
const release=4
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


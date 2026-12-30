;(()=>{
  if(navigator.standalone||matchMedia('(display-mode: standalone)').matches)return
  const guide=document.getElementById('guide')
  const tip=document.getElementById('tip')
  const button=document.getElementById('install')
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)
  guide.hidden=false
  if(location.protocol!=='https:'){
    tip.textContent='局域网浏览模式 · 可直接查看比赛。请保持电脑服务运行，安装应用需使用 HTTPS 地址。'
    return
  }
  if(/MicroMessenger/i.test(navigator.userAgent)){
    tip.textContent='点击微信右上角「···」，选择在'+(ios?' Safari ':'系统浏览器')+'中打开，再按提示添加到主屏幕。'
    return
  }
  tip.textContent=ios?'在 Safari 中点击「分享」→「添加到主屏幕」→「添加」。':'打开 Chrome 菜单，选择「添加到主屏幕」或「安装应用」。'
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault()
    button.hidden=false
    button.onclick=async()=>{
      button.hidden=true
      await event.prompt()
    }
  })
  window.addEventListener('appinstalled',()=>{guide.hidden=true})
})()

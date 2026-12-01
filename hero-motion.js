/* Existing media, loaded after the page. No network/animation under a data or motion limit. */
(function(){
  'use strict';
  const initialized=new WeakSet();
  const interval=6000;
  function init(root){
    if(initialized.has(root))return;
    initialized.add(root);
    const interval=root.dataset.heroKey==='ai'?5000:6000;
    const frames=Array.from(root.querySelectorAll('[data-hero-frame]'));
    if(frames.length<2)return;
    const controls=root.querySelector('[data-hero-controls]');
    const pause=root.querySelector('[data-hero-pause]');
    const caption=root.querySelector('[data-hero-caption]');
    const counter=root.querySelector('[data-hero-count]');
    if(!controls||!pause)return;
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const limited=()=>preference.matches||Boolean(connection?.saveData)||/^(slow-)?2g$/.test(connection?.effectiveType||'');
    let active=0,timer=null,started=0,remaining=interval,ready=false,userPaused=false,inView=true,loading=false;
    const now=()=>performance.now();
    function stop(){
      if(timer!==null){clearTimeout(timer);timer=null;remaining=Math.max(0,remaining-(now()-started));}
      root.classList.remove('is-running');
    }
    function sync(){
      stop();
      const staticMode=limited();
      root.classList.toggle('is-static',staticMode);
      controls.hidden=staticMode||!ready;
      pause.textContent=userPaused?'Продолжить':'Пауза';
      pause.setAttribute('aria-pressed',String(userPaused));
      pause.setAttribute('aria-label',userPaused?'Продолжить смену фотографий':'Пауза: остановить смену фотографий');
      if(staticMode){
        if(active!==0)show(0);
        return;
      }
      if(!ready||userPaused||!inView||document.hidden)return;
      root.classList.add('is-running');
      started=now();timer=setTimeout(()=>{timer=null;remaining=interval;show((active+1)%frames.length);sync();},remaining);
    }
    function show(index){
      active=index;
      frames.forEach((frame,i)=>{
        frame.classList.toggle('is-active',i===index);
        frame.setAttribute('aria-hidden',String(i!==index));
      });
      const frame=frames[index];
      root.dataset.copyPosition=frame.dataset.copyPosition||'bottom-left';
      root.dataset.mediaKind=frame.dataset.mediaKind||'landscape';
      if(caption)caption.textContent=frame.dataset.caption||'';
      if(counter)counter.textContent=String(index+1).padStart(2,'0')+' / '+String(frames.length).padStart(2,'0');
    }
    function loadedImage(image){
      return new Promise(resolve=>{
        const done=()=>{image.removeEventListener('load',done);image.removeEventListener('error',done);resolve(image.naturalWidth>0);};
        image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});
        if(image.dataset.heroSizes)image.sizes=image.dataset.heroSizes;
        if(image.dataset.heroSrcset)image.srcset=image.dataset.heroSrcset;
        image.src=image.dataset.heroSrc;
        if(image.complete)done();
      });
    }
    async function loadOthers(){
      if(ready||loading||limited())return;
      loading=true;
      const results=await Promise.all(frames.slice(1).map(async frame=>(await Promise.all(Array.from(frame.querySelectorAll('img')).map(loadedImage))).every(Boolean)));
      loading=false;
      // A missing scene must never replace the first usable photograph.
      if(results.some(ok=>!ok)){root.classList.add('is-static');return;}
      frames.forEach(frame=>{frame.hidden=false;});
      ready=true;
      root.classList.add('has-hero-motion');
      sync();
    }
    const idle=()=>{
      if(limited())return;
      if('requestIdleCallback' in window)window.requestIdleCallback(loadOthers,{timeout:1500});
      else setTimeout(loadOthers,1);
    };
    pause.addEventListener('click',()=>{userPaused=!userPaused;sync();});
    for(const [selector,direction] of [['[data-hero-prev]',-1],['[data-hero-next]',1]])root.querySelector(selector)?.addEventListener('click',()=>{if(!ready)return;stop();remaining=interval;show((active+direction+frames.length)%frames.length);sync();});
    document.addEventListener('visibilitychange',sync);
    const change=()=>{
      if(limited()){stop();show(0);remaining=interval;sync();}
      else{userPaused=true;sync();if(document.readyState==='complete')idle();}
    };
    if(preference.addEventListener)preference.addEventListener('change',change);
    else preference.addListener?.(change);
    connection?.addEventListener?.('change',change);
    if('IntersectionObserver' in window){
      inView=false;
      const observer=new IntersectionObserver(entries=>{inView=entries.some(entry=>entry.isIntersecting);sync();},{threshold:0.05});
      observer.observe(root);
    }
    if(document.readyState==='complete')idle();else window.addEventListener('load',idle,{once:true});
    sync();
  }
  function initAll(){document.querySelectorAll('[data-page-hero]').forEach(init);}
  window.FitaparPageHeroes={init:initAll};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initAll,{once:true});else initAll();
})();

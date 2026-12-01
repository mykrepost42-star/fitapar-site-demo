/* A visitor opens the film; there is no background video download or autoplay. */
(function(global){
  'use strict';
  const document=global.document;
  if(!document)return;
  const mounted=new WeakSet();
  function init(){
    for(const panel of document.querySelectorAll('[data-bath-film]')){
      if(mounted.has(panel))continue;
      const video=panel.querySelector('[data-bath-film-video]');
      if(!video)continue;
      mounted.add(panel);
      panel.addEventListener('toggle',()=>{
        if(!panel.open){video.pause();return;}
        if(document.hidden)return;
        if(video.ended)video.currentTime=0;
        try{
          const play=video.play();
          play?.then?.(()=>{if(!panel.open||document.hidden)video.pause();})?.catch?.(()=>{});
        }catch{}
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});
      global.addEventListener('pagehide',()=>video.pause());
    }
  }
  if(global.FitaparBathFilm){global.FitaparBathFilm.init();return;}
  global.FitaparBathFilm={init};init();
})(typeof window!=='undefined'?window:globalThis);

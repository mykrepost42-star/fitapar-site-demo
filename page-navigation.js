(() => {
 'use strict';
 const main=document.querySelector('main');if(!main)return;
 const button=document.createElement('button');button.type='button';button.className='back-to-top';button.hidden=true;button.setAttribute('aria-label','Вернуться к началу страницы');button.innerHTML='<span aria-hidden="true">↑</span><span class="back-to-top-label">Наверх</span>';document.body.append(button);
 let scheduled=false;
 function update(){scheduled=false;button.hidden=scrollY<innerHeight||Boolean(document.querySelector('dialog[open]'));let bottom=22;const selection=document.querySelector('.selection-counter');if(selection&&!selection.hidden){const r=selection.getBoundingClientRect();if(r.width&&r.top<innerHeight&&r.right>innerWidth-200)bottom=Math.max(bottom,innerHeight-r.top+12)}button.style.bottom=bottom+'px';}
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update)}};
 button.addEventListener('click',()=>{scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});const target=document.querySelector('h1')||main;const had=target.hasAttribute('tabindex');if(!had)target.setAttribute('tabindex','-1');target.focus({preventScroll:true});if(!had)target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});});
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);new MutationObserver(schedule).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});update();
 const key='fitapar:view:'+location.pathname+location.search,returnKey='fitapar:return-to';
 const get=k=>{try{return JSON.parse(sessionStorage.getItem(k))}catch{return null}};
 const put=(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}};
 function snapshot(){const tracks=[...document.querySelectorAll('[data-horizontal-track],[data-review-track]')].map((n,i)=>({id:n.id||i,left:n.scrollLeft}));put(key,{y:scrollY,tracks});}
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;let url;try{url=new URL(a.href,location.href)}catch{return}if(url.origin!==location.origin)return;snapshot();if(a.matches('[data-return-to-list]'))put(returnKey,url.pathname+url.search);});
 addEventListener('pagehide',snapshot);
 addEventListener('pageshow',event=>{if(event.persisted)return;const back=performance.getEntriesByType('navigation')[0]?.type==='back_forward',requested=get(returnKey)===(location.pathname+location.search);if(!back&&!requested)return;const state=get(key);if(!state||!Number.isFinite(state.y))return;if(requested)try{sessionStorage.removeItem(returnKey)}catch{};let attempts=0;function restore(){document.querySelectorAll('[data-horizontal-track],[data-review-track]').forEach((track,i)=>{const found=state.tracks?.find(x=>x.id===(track.id||i));if(found)track.scrollLeft=found.left});scrollTo({top:state.y,behavior:'instant'});if(++attempts<3)setTimeout(restore,150)}addEventListener('fitapar:catalogue-ready',restore,{once:true});requestAnimationFrame(restore);});
})();
// 03.12.2026: переход по якорю на длинных страницах. Высота секций уточняется после прокрутки (ленивые изображения, отложенная отрисовка), поэтому
// после загрузки возвращаем нужную секцию на место, пока посетитель сам не начал листать.
(() => {
 'use strict';
 if(!location.hash||location.hash.length<2)return;
 let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
 let touched=false;
 const stop=()=>{touched=true};
 ['wheel','touchstart','keydown','mousedown'].forEach(name=>addEventListener(name,stop,{passive:true,once:true}));
 const settle=()=>{if(touched)return;const target=document.getElementById(id);if(!target||target.closest('dialog'))return;target.scrollIntoView({block:'start',behavior:'auto'})};
 [0,250,700,1500,3000].forEach(ms=>setTimeout(settle,ms));
 addEventListener('load',()=>setTimeout(settle,0),{once:true});
})();

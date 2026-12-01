(function(global){
 'use strict';
 const document=global.document;if(!document)return;
 const cache=new Map(),pending=new WeakMap();
 function viaScript(url){return new Promise((resolve,reject)=>{const ready=()=>global.__fitaparDeferred?.[url];if(ready())return resolve(ready());const script=document.createElement('script');script.src=url.replace(/\.json$/,'.js');script.onload=()=>ready()?resolve(ready()):reject(Error('Missing payload'));script.onerror=()=>reject(Error('Script failed'));document.head.append(script);});}
 // При открытии с диска fetch недоступен: тогда берём ту же копию данных из .js рядом.
 function payload(url){if(!cache.has(url))cache.set(url,(global.location.protocol==='file:'?viaScript(url):fetch(url,{credentials:'same-origin'}).then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();}).catch(()=>viaScript(url))).catch(error=>{cache.delete(url);throw error;}));return cache.get(url);}
 function load(details){
  if(details.dataset.deferredLoaded)return Promise.resolve();
  if(pending.has(details))return pending.get(details);
  const target=details.querySelector('[data-deferred-body]');if(!target)return Promise.resolve();
  details.setAttribute('aria-busy','true');
  const task=payload(details.dataset.detailSource).then(data=>{
   const html=data.details?.[details.dataset.deferredDetail];if(typeof html!=='string')throw Error('Missing detail');
   target.innerHTML=html;details.dataset.deferredLoaded='true';details.dispatchEvent(new CustomEvent('fitapar:content-ready',{bubbles:true}));
  }).catch(()=>{target.replaceChildren();const text=document.createElement('p');text.textContent='Не удалось загрузить подробности.';const retry=document.createElement('button');retry.type='button';retry.className='text-link';retry.dataset.deferredRetry='';retry.textContent='Попробовать ещё раз';target.append(text,retry);}).finally(()=>{pending.delete(details);details.removeAttribute('aria-busy');});
  pending.set(details,task);return task;
 }
 document.addEventListener('toggle',event=>{const details=event.target;if(details.matches?.('[data-deferred-detail]')&&details.open)load(details);},true);
 document.addEventListener('click',event=>{const retry=event.target.closest?.('[data-deferred-retry]');if(retry)load(retry.closest('[data-deferred-detail]'));});
 function revealHash(){let id;try{id=decodeURIComponent(global.location.hash.slice(1));}catch{return;}const target=document.getElementById(id);if(!target)return;const owner=target.dataset.ownerHref;if(owner){global.location.replace(owner);return;}const details=target.closest('[data-deferred-detail]');if(details){details.open=true;load(details).then(()=>document.getElementById(id)?.scrollIntoView());}}
 global.addEventListener('hashchange',revealHash);revealHash();
 document.querySelectorAll('[data-deferred-detail][open]').forEach(load);
})(typeof window!=='undefined'?window:globalThis);

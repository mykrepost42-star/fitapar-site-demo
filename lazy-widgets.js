(function(global){
 'use strict';
 const document=global.document;if(!document)return;
 const mediaObserver=global.IntersectionObserver?new global.IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){showImage(entry.target);mediaObserver.unobserve(entry.target);}}),{rootMargin:'200px'}):null;
 function showImage(img){if(img.dataset.lazySrcset)img.srcset=img.dataset.lazySrcset;img.src=img.dataset.lazySrc;}
 document.querySelectorAll('img[data-lazy-src]').forEach(img=>mediaObserver?mediaObserver.observe(img):showImage(img));
 const scripts=new Map();
 const payloads=new Map();
 function hydratePayloads(){return Promise.all([...document.querySelectorAll('script[data-json-src]')].map(node=>{
  const url=node.dataset.jsonSrc;
  if(!payloads.has(url)){
   const request=global.location?.protocol==='file:'?new Promise((resolve,reject)=>{
    if(global.__fitaparDeferred&&Object.prototype.hasOwnProperty.call(global.__fitaparDeferred,url)){resolve(global.__fitaparDeferred[url]);return;}
    if(!/^assets\/catalogue-data\/[a-z0-9-]+\.json$/i.test(url)){reject(Error('Invalid local data path'));return;}
    const carrier=document.createElement('script');carrier.src=url.replace(/\.json$/i,'.js');
    carrier.onload=()=>{if(global.__fitaparDeferred&&Object.prototype.hasOwnProperty.call(global.__fitaparDeferred,url))resolve(global.__fitaparDeferred[url]);else reject(Error('Local data unavailable'));};
    carrier.onerror=()=>reject(Error('Local data unavailable'));document.head.append(carrier);
   }):fetch(url,{credentials:'same-origin'}).then(response=>{if(!response.ok)throw Error('Data unavailable');return response.json();});
   payloads.set(url,request.catch(error=>{payloads.delete(url);throw error;}));
  }
  return payloads.get(url).then(data=>{node.textContent=JSON.stringify(data);});
 }));}
 function load(marker){
  const src=marker.dataset.widgetSrc;if(scripts.has(src))return scripts.get(src);
  const task=hydratePayloads().then(()=>new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.async=false;script.onload=resolve;script.onerror=()=>reject(Error('Widget unavailable: '+src));document.head.append(script);})).catch(error=>{scripts.delete(src);throw error;});
  scripts.set(src,task);return task;
 }
 document.querySelectorAll('script[data-widget-src]').forEach(marker=>{
  const selector=marker.dataset.widgetSelector,roots=[...document.querySelectorAll(selector)];if(!roots.length)return;
  let observer,ready=false;
  const activate=()=>{if(ready)return Promise.resolve();observer?.disconnect();return load(marker).then(()=>{ready=true;roots.forEach(root=>root.removeAttribute('aria-busy'));}).catch(()=>{roots.forEach(root=>root.removeAttribute('aria-busy'));});};
  if(marker.dataset.widgetSrc==='clothing-catalog.js')document.addEventListener?.('click',event=>{
   if(ready||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const target=event.target.closest?.('[data-catalog-open]');
   if(!target||roots.some(root=>root.contains(target)))return;
   event.preventDefault();event.stopImmediatePropagation();
   target.setAttribute('aria-busy','true');
   activate().then(()=>{target.removeAttribute('aria-busy');if(ready&&target.isConnected)target.click();});
  },true);
  roots.forEach(root=>{
   root.addEventListener('focusin',()=>activate(),{once:true});
   root.addEventListener('click',event=>{
    if(ready||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const target=event.target.closest('button,a,input,select,summary');if(!target)return;
    if(target.tagName==='A'&&!target.getAttribute('href')?.startsWith('#'))return;
    event.preventDefault();event.stopImmediatePropagation();root.setAttribute('aria-busy','true');activate().then(()=>{if(ready&&target.isConnected)target.click();});
   },true);
  });
  if(global.IntersectionObserver){observer=new global.IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))activate();},{rootMargin:'200px'});roots.forEach(root=>observer.observe(root));}
  else activate();
  function hash(){let target;try{target=document.getElementById(decodeURIComponent(global.location.hash.slice(1)));}catch{return;}if(target&&roots.some(root=>root===target||root.contains(target)))activate();}
  global.addEventListener('hashchange',hash);hash();
 });
})(typeof window!=='undefined'?window:globalThis);

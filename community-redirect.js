(function(root){
  'use strict';
  function destination(hash,routes){
    if(hash==='#zhogovo-2027'||hash==='#zhogovo-season')return routes.registration;
    if(hash==='#zhogovo-2026'||hash==='#zhogovo-2025')return routes.archive;
    if(hash==='#contact')return routes.hub+'#contact';
    return routes.people;
  }
  if(typeof module==='object'&&module.exports)module.exports={destination};
  const payload=root.document?.querySelector('[data-community-routes]');
  if(!payload)return;
  try{root.location.replace(destination(root.location.hash,JSON.parse(payload.textContent)));}catch{/* Direct links remain available. */}
})(typeof window==='undefined'?globalThis:window);

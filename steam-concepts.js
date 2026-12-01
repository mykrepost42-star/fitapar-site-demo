// Progressive enhancement: all concepts and views remain readable without JS.
document.querySelectorAll('[data-steam-concepts]').forEach(root=>{
 const tabs=[...root.querySelectorAll('[data-steam-select]')];
 const panels=[...root.querySelectorAll('[data-steam-panel]')];
 function activate(items,contents,index,attribute){items.forEach((tab,n)=>{tab.setAttribute('aria-selected',String(n===index));tab.tabIndex=n===index?0:-1;contents[n].hidden=n!==index;});}
 function enhance(items,contents,parent,attribute){
  if(!items.length||items.length!==contents.length)return;
  parent.setAttribute('role','tablist');
  items.forEach((tab,index)=>{tab.setAttribute('role','tab');tab.setAttribute('aria-controls',contents[index].id);contents[index].setAttribute('role','tabpanel');contents[index].setAttribute('aria-labelledby',tab.id);
   tab.addEventListener('click',event=>{event.preventDefault();activate(items,contents,index,attribute);});
   tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%items.length;else if(event.key==='ArrowLeft')next=(index+items.length-1)%items.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=items.length-1;else return;event.preventDefault();activate(items,contents,next,attribute);items[next].focus();});
  });activate(items,contents,0,attribute);
 }
 enhance(tabs,panels,root.querySelector('[data-steam-tabs]'),'data-steam-select');
 panels.forEach(panel=>enhance([...panel.querySelectorAll('[data-steam-view-select]')],[...panel.querySelectorAll('[data-steam-view]')],panel.querySelector('[data-steam-view-tabs]'),'data-steam-view-select'));
 // Deep links reveal their containing tab and details before the browser scrolls.
 function reveal(hash){if(!hash)return;let target;try{target=document.getElementById(decodeURIComponent(hash.replace(/^#/,'')));}catch{return;}if(!target||!root.contains(target))return;const panel=target.closest('[data-steam-panel]');if(panel)activate(tabs,panels,panels.indexOf(panel));const view=target.closest('[data-steam-view]');if(view){const vs=[...panel.querySelectorAll('[data-steam-view]')],ts=[...panel.querySelectorAll('[data-steam-view-select]')];activate(ts,vs,vs.indexOf(view));}for(let el=target;el&&el!==root;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}
 window.addEventListener('hashchange',()=>reveal(location.hash));
 root.addEventListener('click',event=>{const a=event.target.closest('a[href^="#"]');if(a&&!a.matches('[role="tab"]'))reveal(a.hash);});
 reveal(location.hash);
});

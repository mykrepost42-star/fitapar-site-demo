(()=>{'use strict';
for(const root of document.querySelectorAll('[data-ai-workflows]')){
 const tabs=[...root.querySelectorAll('[data-workflow-tab]')],panels=[...root.querySelectorAll('[data-workflow-panel]')];
 function select(id,focus=false){tabs.forEach(t=>{const on=t.dataset.workflowTab===id;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;if(on&&focus)t.focus()});panels.forEach(p=>p.hidden=p.dataset.workflowPanel!==id)}
 tabs.forEach((t,i)=>{t.addEventListener('click',()=>select(t.dataset.workflowTab));t.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=i+1;if(e.key==='ArrowLeft')n=i-1;if(e.key==='Home')n=0;if(e.key==='End')n=tabs.length-1;if(n!==undefined){e.preventDefault();select(tabs[(n+tabs.length)%tabs.length].dataset.workflowTab,true)}})});
 function reveal(target){const panel=target?.closest('[data-workflow-panel]');if(panel)select(panel.dataset.workflowPanel);for(let n=target?.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true}
 function hash(){let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}const target=document.getElementById(id);if(target){reveal(target);requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))}}
 document.addEventListener('click',e=>{const a=e.target?.closest('a[href^="#"]');if(!a)return;let id;try{id=decodeURIComponent(a.getAttribute('href').slice(1))}catch{return}reveal(document.getElementById(id))});
 root.querySelector('[data-workflow-tabs]').hidden=false;root.classList.add('is-ready');select(tabs[0]?.dataset.workflowTab);window.addEventListener('hashchange',hash);if(location.hash)hash();
}
for(const root of document.querySelectorAll('[data-visual-journey]')){
 const buttons=[...root.querySelectorAll('[data-visual-step]')],panels=[...root.querySelectorAll('[data-visual-step-panel]')];
 buttons.forEach(b=>b.addEventListener('click',()=>{buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));panels.forEach(p=>p.hidden=p.dataset.visualStepPanel!==b.dataset.visualStep)}));
}
})();
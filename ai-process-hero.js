document.querySelectorAll('[data-ai-process-hero]').forEach(root=>{
 const tabs=[...root.querySelectorAll('[data-ai-hero-choice]')],panels=[...root.querySelectorAll('[data-ai-hero-example]')];
 function select(index,focus=false){index=(index+tabs.length)%tabs.length;tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});if(focus)tabs[index].focus();}
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(i));tab.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=i+1;if(e.key==='ArrowLeft')n=i-1;if(e.key==='Home')n=0;if(e.key==='End')n=tabs.length-1;if(n!==undefined){e.preventDefault();select(n,true);}});});
});
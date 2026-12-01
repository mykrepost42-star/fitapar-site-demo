(() => {
 'use strict';
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const read=(key,fallback)=>{try{return JSON.parse(sessionStorage.getItem(key))??fallback}catch{return fallback}};
 const save=(key,value)=>{try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}};
 document.querySelectorAll('[data-horizontal-gallery]').forEach(root=>{
  const track=root.querySelector('[data-horizontal-track]'),prev=root.querySelector('[data-horizontal-prev]'),next=root.querySelector('[data-horizontal-next]'),count=root.querySelector('[data-horizontal-count]');if(!track||!prev||!next)return;
  const update=()=>{const cards=[...track.children],box=track.getBoundingClientRect(),visible=cards.map((c,i)=>({i,r:c.getBoundingClientRect()})).filter(x=>x.r.right>box.left+4&&x.r.left<box.right-4);prev.disabled=track.scrollLeft<2;next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-3;if(count&&visible.length)count.textContent=String(visible[0].i+1).padStart(2,'0')+(visible.length>1?'–'+String(visible.at(-1).i+1).padStart(2,'0'):'')+' / '+String(cards.length).padStart(2,'0');};
  const move=dir=>{track.scrollBy({left:dir*(track.clientWidth+parseFloat(getComputedStyle(track).columnGap||0)),behavior:reduced()?'auto':'smooth'});};prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));track.addEventListener('scroll',update,{passive:true});track.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}});addEventListener('resize',update);root.querySelector('.editorial-gallery-controls')?.removeAttribute('hidden');update();
 });
 document.querySelectorAll('[data-audience-switch]').forEach(root=>{
  const tabs=[...root.querySelectorAll('[data-audience-tab]')],panels=[...root.querySelectorAll('[data-audience-panel]')],key='fitapar:audience:'+location.pathname;
  function select(value,focus=false){if(!tabs.some(b=>b.dataset.audienceTab===value))value='bath';tabs.forEach(b=>{const selected=b.dataset.audienceTab===value;b.setAttribute('aria-selected',selected);b.tabIndex=selected?0:-1;if(selected&&focus)b.focus({preventScroll:true})});panels.forEach(p=>p.hidden=p.dataset.audiencePanel!==value);save(key,value);}
  tabs.forEach((b,i)=>{b.addEventListener('click',()=>select(b.dataset.audienceTab));b.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;select(tabs[n].dataset.audienceTab,true)}})});select(read(key,'bath'));
 });
 document.querySelectorAll('[data-booking-example]').forEach(root=>{
  let time='12:00';root.querySelectorAll('[data-booking-time]').forEach(b=>b.addEventListener('click',()=>{time=b.textContent;root.querySelectorAll('[data-booking-time]').forEach(x=>x.setAttribute('aria-pressed',x===b));}));
  root.querySelector('[data-booking-confirm]')?.addEventListener('click',()=>{const date=root.querySelector('[data-booking-date]').value,program=root.querySelector('[data-booking-program]').value;root.querySelector('[data-booking-result]').textContent=date?program+' · '+date.split('-').reverse().join('.')+' · '+time+'. Пример: администратор получил выбор и проверяет доступность.':'Выберите день посещения.';});
 });
 document.querySelectorAll('[data-process-demo]').forEach(root=>{
  const buttons=[...root.querySelectorAll('[data-process-step]')],screens=[...root.querySelectorAll('[data-process-screen]')],play=root.querySelector('[data-process-play]'),status=root.querySelector('[data-process-status]');let index=3,timer=null;
  const stop=()=>{clearInterval(timer);timer=null;play.textContent=reduced()?'Показать следующий шаг':'Смотреть путь · 12 секунд';play.setAttribute('aria-pressed','false')};
  const select=i=>{index=Math.max(0,Math.min(5,i));buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===index));screens.forEach((p,n)=>p.hidden=n!==index);status.textContent=buttons[index].textContent.replace(/^0\d/,'')+' · 0'+(index+1)+' / 06';};
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{stop();select(i)}));root.querySelector('[data-process-reset]')?.addEventListener('click',()=>{stop();select(0)});
  play.addEventListener('click',()=>{if(timer){stop();return}if(reduced()){select((index+1)%6);return}select(0);play.textContent='Пауза';play.setAttribute('aria-pressed','true');let ticks=0;timer=setInterval(()=>{if(document.hidden||!root.getClientRects().length){stop();return}ticks++;if(ticks>=6){stop();return}select(ticks)},2000)});addEventListener('pagehide',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});stop();select(3);
 });
 document.querySelectorAll('[data-economy-example]').forEach(root=>{
  const fields=['visits','ticket','cost'].map(x=>root.querySelector('[data-economy-'+x+']')),out=root.querySelector('[data-economy-output]');
  fields.forEach(f=>f.addEventListener('input',()=>{if(fields.some(x=>x.value===''||!Number.isFinite(x.valueAsNumber)||x.valueAsNumber<0)){out.textContent='Введите три неотрицательных значения за один период';return}const[v,t,c]=fields.map(x=>x.valueAsNumber);out.textContent='Поступления: '+(v*t).toLocaleString('ru-RU')+' ₽ · разница с расходами: '+(v*t-c).toLocaleString('ru-RU')+' ₽';}));
 });
 document.querySelectorAll('[data-agent-system]').forEach(root=>{
  const buttons=[...root.querySelectorAll('[data-agent-role]')],panels=[...root.querySelectorAll('[data-agent-case]')];
  const select=id=>{buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.agentRole===id));panels.forEach(p=>p.hidden=p.dataset.agentCase!==id);root.dataset.activeRole=id;};
  buttons.forEach((b,i)=>{b.addEventListener('click',()=>select(b.dataset.agentRole));b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const n=(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+buttons.length)%buttons.length;select(buttons[n].dataset.agentRole);buttons[n].focus({preventScroll:true})})});select(buttons[0].dataset.agentRole);
 });
})();

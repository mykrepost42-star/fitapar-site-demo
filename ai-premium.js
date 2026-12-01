// Страница ИИ, правка Нади 24.11.2026: демо-переписка по вкладкам и «Разложите путь гостя».
// Без JS вся переписка и все ответы видны сразу. При «уменьшить движение» реплики не анимируются.
(function () {
  'use strict';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function mountChat(root) {
    const tabs = [...root.querySelectorAll('[data-chat-tab]')];
    const panels = [...root.querySelectorAll('[data-chat-panel]')];
    let timers = [];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    function play(panel) {
      clear();
      const steps = [...panel.querySelectorAll('[data-chat-step]')];
      const typing = panel.querySelector('[data-chat-typing]');
      if (reduced) { steps.forEach(s => s.classList.add('is-shown')); return; }
      steps.forEach(s => s.classList.remove('is-shown'));
      typing?.classList.remove('is-shown');
      const delays = [150, 1500, 2300, 3000, 3700];
      steps[0] && timers.push(setTimeout(() => steps[0].classList.add('is-shown'), delays[0]));
      timers.push(setTimeout(() => typing?.classList.add('is-shown'), 650));
      timers.push(setTimeout(() => typing?.classList.remove('is-shown'), delays[1]));
      steps.slice(1).forEach((s, i) => timers.push(setTimeout(() => s.classList.add('is-shown'), delays[i + 1] || 3700 + i * 600)));
    }
    function select(tab, focus) {
      tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      panels.forEach(p => { p.hidden = p.dataset.chatPanel !== tab.dataset.chatTab; });
      if (focus) tab.focus();
      play(panels.find(p => !p.hidden));
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        const d = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key];
        if (!d) return;
        e.preventDefault();
        select(tabs[(i + d + tabs.length) % tabs.length], true);
      });
    });
    root.classList.add('is-live');
    const start = () => select(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, {threshold: .3});
      io.observe(root);
    } else start();
  }

  function mountJourney(root) {
    const chips = [...root.querySelectorAll('[data-journey-step]')];
    const cols = Object.fromEntries([...root.querySelectorAll('[data-journey-col]')].map(c => [c.dataset.journeyCol, c]));
    const progress = root.querySelector('[data-journey-progress]');
    const total = chips.length;
    function render() {
      Object.values(cols).forEach(col => {
        const list = col.querySelector('[data-journey-drop]');
        list.replaceChildren();
        chips.filter(c => c.getAttribute('aria-pressed') === 'true' && c.dataset.to === col.dataset.journeyCol).forEach(c => {
          const li = document.createElement('li');
          li.textContent = c.textContent.replace(/^\d+/, '').trim();
          list.append(li);
        });
        col.querySelector('[data-journey-count]').textContent = list.children.length;
      });
      const done = chips.filter(c => c.getAttribute('aria-pressed') === 'true').length;
      progress.textContent = 'Разложено ' + done + ' из ' + total;
    }
    function place(chip, on) {
      chip.setAttribute('aria-pressed', String(on));
      chip.closest('li').classList.toggle('is-placed', on);
    }
    chips.forEach(chip => chip.addEventListener('click', () => { place(chip, chip.getAttribute('aria-pressed') !== 'true'); render(); }));
    root.querySelector('[data-journey-all]')?.addEventListener('click', () => { chips.forEach(c => place(c, true)); render(); });
    root.querySelector('[data-journey-reset]')?.addEventListener('click', () => { chips.forEach(c => place(c, false)); render(); });
    root.classList.add('is-live');
    render();
  }

  document.querySelectorAll('[data-ai-chat]').forEach(mountChat);
  document.querySelectorAll('[data-ai-journey]').forEach(mountJourney);
})();

// Illustrative sequence only: no external actions or customer data.
document.querySelectorAll('[data-ai-motion]').forEach(root=>{
 const tabs=[...root.querySelectorAll('[data-ai-motion-tab]')],panels=[...root.querySelectorAll('[data-ai-motion-panel]')],steps=[...root.querySelectorAll('[data-ai-motion-step]')],pause=root.querySelector('[data-ai-motion-pause]'),run=root.querySelector('[data-ai-motion-run]'),approve=root.querySelector('[data-ai-motion-approve]'),status=root.querySelector('[data-ai-motion-status]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let index=0,elapsed=0,paused=false,visible=false,running=false,stage=0;
 const labels=['Задача передана помощнику','Помощник готовит результат','Черновик готов — проверьте результат','В примере результат проверен сотрудником'];
 function show(step){stage=step;root.classList.toggle('is-running',running&&step<2);root.dataset.aiMotionStage=String(step);const blocks=[...panels[index].querySelectorAll('.ai-live-task,.ai-live-agent,.ai-live-result,.ai-live-check')];blocks.forEach((block,n)=>{block.classList.toggle('is-current',n===step);block.classList.toggle('is-complete',n<step)});steps.forEach((s,n)=>s.classList.toggle('is-active',n===step));approve.disabled=step!==2;status.textContent=labels[step];}
 function select(i,focus=false,start=false){index=i;elapsed=0;running=false;tabs.forEach((t,n)=>{t.setAttribute('aria-selected',String(n===i));t.tabIndex=n===i?0:-1});panels.forEach((p,n)=>p.hidden=n!==i);show(0);status.textContent='Выберите задачу и покажите выполнение';if(focus)tabs[i].focus();if(start)play();}
 function state(){root.classList.toggle('is-paused',paused);pause.textContent=paused?'Продолжить':'Пауза';pause.setAttribute('aria-pressed',String(paused));}
 function play(){elapsed=0;paused=false;running=true;show(0);state();run.textContent='Повторить пример';if(reduced){show(2);running=false;}}
 tabs.forEach((t,i)=>{t.addEventListener('click',()=>select(i,false,true));t.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;if(n!==undefined){e.preventDefault();select(n,true,true)}})});
 run.addEventListener('click',play);approve.addEventListener('click',()=>{if(stage===2){show(3);running=false;}});pause.addEventListener('click',()=>{paused=!paused;state()});new IntersectionObserver(entries=>visible=entries[0].isIntersecting).observe(root);
 setInterval(()=>{if(!running||paused||!visible||document.hidden)return;elapsed+=100;const next=elapsed<800?0:elapsed<1800?1:2;if(next!==stage)show(next);if(next===2)running=false;},100);select(0);state();
});

if(document.querySelector('[data-ai-image-open]')){
 const dialog=document.createElement('dialog');dialog.className='ai-image-dialog';dialog.innerHTML='<button type="button" aria-label="Закрыть фотографию">×</button><img alt="">';document.body.append(dialog);let opener;
 document.querySelectorAll('[data-ai-image-open]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();opener=a;const im=dialog.querySelector('img');im.src=a.href;im.alt=a.querySelector('img')?.alt||'Изображение этапа';dialog.showModal()}));dialog.querySelector('button').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>opener?.focus());
}

document.querySelectorAll('[data-ai-development-band]').forEach(root=>{
 const button=root.querySelector('[data-development-pause]');let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const state=()=>{root.classList.toggle('is-paused',paused);button.setAttribute('aria-pressed',String(paused));button.textContent=paused?'Продолжить':'Пауза'};
 button.addEventListener('click',()=>{paused=!paused;state()});state();
 const fit=()=>{root.style.width=document.documentElement.clientWidth+'px';root.style.marginLeft='0';root.style.marginRight='0';const left=root.getBoundingClientRect().left;root.style.marginLeft=-left+'px';root.style.marginRight=-left+'px'};fit();window.addEventListener('resize',fit);
});

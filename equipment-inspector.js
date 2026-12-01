(() => {
  'use strict';
  for (const scene of document.querySelectorAll('[data-equip-scene]')) {
    const explorer = scene.querySelector('[data-equip-explorer]');
    const list = explorer?.querySelector('.equip-list');
    const panels = [...(explorer?.querySelectorAll('[data-equip-detail]') || [])];
    const controls = [...scene.querySelectorAll('[data-equip-select]')];
    if (!list || !panels.length) continue;
    const stage = document.createElement('div');stage.className = 'equip-detail-stage';
    stage.append(...panels);list.after(stage);explorer.classList.add('is-ready');
    // Правка Нади 23.11.2026: выбор предметов — маленькая строка со стрелками под карточкой, карточка выше.
    const nav = document.createElement('div');nav.className = 'equip-nav';
    const arrowButton = (label, sign) => {const b = document.createElement('button');b.type = 'button';b.className = 'equip-nav-arrow';b.setAttribute('aria-label', label);b.textContent = sign;return b;};
    const prevButton = arrowButton('Предыдущий предмет', '←');
    const nextButton = arrowButton('Следующий предмет', '→');
    nav.append(prevButton, list, nextButton);stage.append(nav);
    let current = 0;
    const status = explorer.querySelector('[data-equip-status]');
    const activate = (id, fromPhoto = false) => {
      const selected = panels.find(panel => panel.dataset.equipDetail === id);
      if (!selected) return;
      panels.forEach(panel => {panel.hidden = panel !== selected;});
      current = panels.indexOf(selected);
      controls.forEach(control => control.setAttribute('aria-pressed',String(control.dataset.equipSelect === id)));
      if (fromPhoto) {
        selected.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
        const choice = list.querySelector(`[data-equip-select="${id}"]`);
        choice?.focus({preventScroll:true});
      }
      window.fitaparTrack?.('equipment_view',{kind:id});
    };
    for (const control of controls) {
      control.setAttribute('role','button');
      control.setAttribute('aria-controls','equip-detail-'+control.dataset.equipSelect);
      const choose = () => {
        activate(control.dataset.equipSelect,control.classList.contains('hotspot'));
        const hash = control.getAttribute('href');
        if (/^#equip-point-[1-4]$/.test(hash)) window.history.replaceState(null,'',hash);
      };
      control.addEventListener('click',event=>{event.preventDefault();choose();});
      control.addEventListener('keydown',event=>{if(event.key===' '){event.preventDefault();choose();}});
    }
    const step = direction => activate(panels[(current + direction + panels.length) % panels.length].dataset.equipDetail);
    prevButton.addEventListener('click', () => step(-1));
    nextButton.addEventListener('click', () => step(1));
    panels.forEach(panel=>{
      const button=panel.querySelector('[data-equip-add]');
      if (!button) return;
      button.hidden=false;
      button.textContent='+ В подборку';
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>{
        if (status) status.textContent='Количество и состав можно проверить в подборке.';
      });
    });
    document.dispatchEvent(new CustomEvent('fitapar:selection-controls-ready'));
    const fromHash = () => /^#equip-point-[1-4]$/.test(location.hash) ? document.querySelector(location.hash)?.querySelector('[data-equip-select]')?.dataset.equipSelect : null;
    activate(fromHash() || panels[0].dataset.equipDetail);
    window.addEventListener('hashchange',()=>{const id=fromHash();if(id)activate(id);});
  }
})();

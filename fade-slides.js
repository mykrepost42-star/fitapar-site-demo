// Сменяющиеся кадры (24.11.2026): концепции одежды и этапы партии.
// Автосмена только когда блок на экране; пауза при наведении и фокусе;
// при reduced motion кадры листаются только кнопками. Без JS виден первый кадр.
(() => {
  const INTERVAL_MS = 4500;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function setup(root) {
    const slides = [...root.querySelectorAll('[data-slide]')];
    if (slides.length < 2) return;
    const count = root.querySelector('[data-slides-count]');
    let index = 0;
    let timer = 0;
    let visible = false;
    let hovered = false;

    const show = next => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const active = i === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        slide.tabIndex = active ? 0 : -1;
      });
      if (count) count.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      root.dispatchEvent(new CustomEvent('fade-slides:show', {detail: {index}}));
    };
    // Ведомые слайды (data-slides-follow) повторяют номер кадра ведущих и не запускают свой таймер.
    const leader = root.dataset.slidesFollow ? document.getElementById(root.dataset.slidesFollow) : null;
    const stop = () => { clearInterval(timer); timer = 0; };
    const start = () => {
      stop();
      if (leader || root.hasAttribute('data-slides-manual')) return;
      if (reduceMotion.matches || !visible || hovered || document.hidden) return;
      timer = setInterval(() => show(index + 1), INTERVAL_MS);
    };

    root.classList.add('is-ready');
    show(0);
    leader?.addEventListener('fade-slides:show', event => show(event.detail.index));
    root.querySelector('[data-slides-prev]')?.addEventListener('click', () => { show(index - 1); start(); });
    root.querySelector('[data-slides-next]')?.addEventListener('click', () => { show(index + 1); start(); });
    root.addEventListener('pointerenter', () => { hovered = true; stop(); });
    root.addEventListener('pointerleave', () => { hovered = false; start(); });
    root.addEventListener('focusin', () => { hovered = true; stop(); });
    root.addEventListener('focusout', () => { hovered = false; start(); });
    document.addEventListener('visibilitychange', start);
    new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      start();
    }, {threshold: 0.3}).observe(root);
  }

  document.querySelectorAll('[data-fade-slides]').forEach(setup);
})();

// Вкладки (24.11.2026): [data-tabs] с ссылками [data-tab] и панелями [data-tab-panel]. Без JS все панели видны подряд.
(() => {
  document.querySelectorAll('[data-tabs]').forEach(root => {
    const tabs = [...root.querySelectorAll('[data-tab]')];
    const panels = [...root.querySelectorAll('[data-tab-panel]')];
    if (!tabs.length || !panels.length) return;
    root.classList.add('is-tabbed');
    const select = (id, focus = false) => {
      tabs.forEach(tab => {
        const active = tab.dataset.tab === id;
        tab.setAttribute('aria-current', active ? 'true' : 'false');
        if (active && focus) tab.focus();
      });
      panels.forEach(panel => { panel.hidden = panel.dataset.tabPanel !== id; });
    };
    tabs.forEach(tab => tab.addEventListener('click', event => { event.preventDefault(); select(tab.dataset.tab); }));
    const fromHash = panels.find(panel => '#' + panel.id === location.hash);
    select(fromHash ? fromHash.dataset.tabPanel : tabs[0].dataset.tab);
  });
})();

// Увеличение картинки по нажатию: [data-zoom-src] открывает крупный кадр поверх страницы.
(() => {
  const triggers = document.querySelectorAll('[data-zoom-src]');
  if (!triggers.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'zoom-dialog';
  dialog.innerHTML = '<button type="button" class="zoom-close" aria-label="Закрыть">×</button><img alt=""><p></p>';
  document.body.append(dialog);
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('p');
  dialog.querySelector('.zoom-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  triggers.forEach(trigger => trigger.addEventListener('click', event => {
    event.preventDefault();
    image.src = trigger.dataset.zoomSrc;
    image.alt = trigger.dataset.zoomAlt || '';
    caption.textContent = trigger.dataset.zoomCaption || '';
    dialog.showModal();
  }));
})();

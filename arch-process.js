// 03.12.2026: шкала из семи шагов на странице «Архитектура и строительство».
// Без JavaScript все шаги раскрыты списком; со скриптом открыт один шаг.
(() => {
  document.querySelectorAll('[data-arch-steps]').forEach(root => {
    const buttons = [...root.querySelectorAll('[data-arch-step]')];
    const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
    if (!buttons.length || panels.some(panel => !panel)) return;

    function open(index, focus = false) {
      buttons.forEach((button, i) => {
        const isOpen = i === index;
        button.setAttribute('aria-expanded', String(isOpen));
        button.closest('li').classList.toggle('is-open', isOpen);
        panels[i].hidden = !isOpen;
      });
      if (focus) buttons[index].focus();
    }

    function indexFromHash() {
      const id = decodeURIComponent(location.hash.slice(1));
      return id ? buttons.findIndex(button => button.closest('li').id === id) : -1;
    }

    buttons.forEach((button, i) => {
      button.addEventListener('click', () => open(i));
      button.addEventListener('keydown', event => {
        const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
        if (!step) return;
        event.preventDefault();
        open((i + step + buttons.length) % buttons.length, true);
      });
    });
    // На широком экране li – display:contents и не имеет своей рамки: прокручиваем к заголовку шага.
    function reveal(index) {
      const item = buttons[index].closest('li');
      const target = getComputedStyle(item).display === 'contents' ? buttons[index].closest('h3') : item;
      target.scrollIntoView({block: 'start'});
    }

    window.addEventListener('hashchange', () => { const i = indexFromHash(); if (i >= 0) { open(i); reveal(i); } });

    root.classList.add('is-enhanced');
    const fromHash = indexFromHash();
    open(fromHash >= 0 ? fromHash : 0);
    if (fromHash >= 0) {
      if (document.readyState === 'complete') reveal(fromHash);
      else window.addEventListener('load', () => reveal(fromHash), {once: true});
    }
  });
})();

/* Optional home AI-role rotation. Without JavaScript every role stays visible. */
(function (global) {
  'use strict';
  const document = global.document;
  if (!document) return;
  if (global.FitaparAiRoleCarousel) {
    global.FitaparAiRoleCarousel.init();
    return;
  }

  const mounted = new WeakSet();

  function mount(root) {
    if (mounted.has(root)) return;
    const slides = [...root.querySelectorAll('[data-role-slide]')];
    const choices = [...root.querySelectorAll('[data-role-choice]')];
    const controls = root.querySelector('[data-role-controls]');
    const toggle = root.querySelector('[data-role-toggle]');
    const count = root.querySelector('[data-role-count]');
    const indexes = choices.map(button => Number(button.dataset.roleChoice));
    if (!slides.length || (choices.length > 0 && choices.length !== slides.length) || !controls || !toggle || !count ||
        indexes.some(index => !Number.isInteger(index) || index < 0 || index >= slides.length) ||
        (choices.length > 0 && new Set(indexes).size !== slides.length)) return;

    const preference = global.matchMedia?.('(prefers-reduced-motion: reduce)');
    const pauseOnHover = root.dataset.rolePauseHover !== 'false';
    const configuredDuration = Number(root.dataset.roleDuration);
    const duration = Number.isFinite(configuredDuration) && configuredDuration >= 1000 ? configuredDuration : 8000;
    const visibleCount = Math.min(slides.length, Math.max(1, Number(root.dataset.roleVisible) || 1));
    const choiceAt = index => choices[indexes.indexOf(index)];
    let active = 0;
    let paused = Boolean(preference?.matches);
    let visible = false;
    let hovered = Boolean(root.matches?.(':hover'));
    let focused = root.contains(document.activeElement);
    let timer = null;
    let generation = 0;

    function show(index) {
      active = (index + slides.length) % slides.length;
      slides.forEach((slide, position) => {
        const slot = (position - active + slides.length) % slides.length;
        const selected = slot < visibleCount;
        slide.setAttribute('data-role-slot', String(slot));
        slide.classList.toggle('is-active', selected);
        slide.setAttribute('aria-hidden', String(!selected));
        slide.inert = !selected;
      });
      choices.forEach((button, position) => {
        const selected = indexes[position] === active;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
      count.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    }

    function canRun() {
      return slides.length > 1 && !paused && visible && !document.hidden && (!pauseOnHover || !hovered) && !focused;
    }

    function cancel() {
      generation++;
      if (timer !== null) global.clearTimeout(timer);
      timer = null;
    }

    function sync() {
      const running = canRun();
      root.classList.toggle('is-running', running);
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.textContent = paused ? 'Продолжить' : 'Пауза';
      if (!running) {cancel(); return;}
      if (timer !== null) return;
      const token = ++generation;
      timer = global.setTimeout(() => {
        if (token !== generation) return;
        timer = null;
        if (!canRun()) {sync(); return;}
        show(active + 1);
        sync();
      }, duration);
    }

    function choose(index) {
      paused = true;
      show(index);
      sync();
    }

    choices.forEach((button, position) => {
      const index = indexes[position];
      button.addEventListener('click', () => choose(index));
      button.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % slides.length;
        else if (event.key === 'ArrowLeft') next = (index + slides.length - 1) % slides.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = slides.length - 1;
        else return;
        event.preventDefault();
        choose(next);
        choiceAt(next).focus();
      });
    });
    toggle.addEventListener('click', () => {
      paused = !paused;
      if (!paused) {
        // An explicit resume overrides the current hover/focus holds without moving DOM focus.
        // A subsequent pointer entry or focus-in establishes a fresh temporary hold.
        hovered = false;
        focused = false;
      }
      sync();
    });
    root.addEventListener('mouseenter', () => {hovered = true; sync();});
    root.addEventListener('mouseleave', () => {hovered = false; sync();});
    root.addEventListener('focusin', () => {focused = true; sync();});
    root.addEventListener('focusout', event => {
      if (root.contains(event.relatedTarget)) return;
      focused = false;
      sync();
    });
    document.addEventListener('visibilitychange', sync);
    const motionChanged = event => {
      // Removing the preference never turns rotation on without a user action.
      if (event.matches) paused = true;
      sync();
    };
    if (preference?.addEventListener) preference.addEventListener('change', motionChanged);
    else if (preference?.addListener) preference.addListener(motionChanged);

    show(0);
    root.classList.add('is-ready');
    controls.hidden = false;
    mounted.add(root);
    if (global.IntersectionObserver) {
      const observer = new global.IntersectionObserver(entries => {
        for (const entry of entries) if (entry.target === root) visible = entry.isIntersecting;
        sync();
      });
      observer.observe(root);
    } else {
      const updateVisibility = () => {
        const rect = root.getBoundingClientRect();
        const height = global.innerHeight || document.documentElement.clientHeight;
        const width = global.innerWidth || document.documentElement.clientWidth;
        visible = rect.bottom > 0 && rect.top < height && rect.right > 0 && rect.left < width;
        sync();
      };
      global.addEventListener('scroll', updateVisibility, {passive: true});
      global.addEventListener('resize', updateVisibility);
      updateVisibility();
    }
    sync();
  }

  function init() {
    for (const root of document.querySelectorAll('[data-ai-roles]')) mount(root);
  }

  global.FitaparAiRoleCarousel = {init};
  init();
})(typeof window !== 'undefined' ? window : globalThis);

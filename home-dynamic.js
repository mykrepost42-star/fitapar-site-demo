// Главная, 04.12.2026: карточки «Задачи вашей бани» по очереди выходят вперёд слева направо и по кругу.
// Пауза при наведении, фокусе, касании, вне экрана и на скрытой вкладке. На телефоне лента сама листается, точки показывают карточку.
// При prefers-reduced-motion движения нет: карточки стоят, точки на телефоне листают ленту по нажатию.
(() => {
  'use strict';
  const STEP_MS = 3600;
  const TOUCH_PAUSE_MS = 6000;
  const root = document.querySelector('[data-owner-cycle]');
  const track = root && root.querySelector('[data-owner-track]');
  const cards = track ? [...track.querySelectorAll('[data-owner-card]')] : [];
  if (cards.length < 2) return;
  const dotsBox = root.querySelector('[data-owner-dots]');
  const dots = dotsBox ? [...dotsBox.querySelectorAll('[data-owner-dot]')] : [];
  const media = query => (window.matchMedia ? window.matchMedia(query) : {matches: false, addEventListener() {}});
  const reduced = media('(prefers-reduced-motion: reduce)');
  const phone = media('(max-width: 620px)');

  let index = 0;
  let timer = null;
  let remaining = STEP_MS;
  let startedAt = 0;
  let visible = false;
  const holds = new Set();

  const scrollToCard = (card, smooth) => {
    if (!phone.matches) return;
    const left = card.offsetLeft - track.offsetLeft;
    if (typeof track.scrollTo === 'function') track.scrollTo({left, behavior: smooth && !reduced.matches ? 'smooth' : 'auto'});
    else track.scrollLeft = left;
  };

  const show = (next, {scroll = true, smooth = true} = {}) => {
    index = (next + cards.length) % cards.length;
    cards.forEach((card, i) => card.classList.toggle('is-active', i === index));
    dots.forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false'));
    if (scroll) scrollToCard(cards[index], smooth);
  };

  const stop = () => { if (timer !== null) clearTimeout(timer); timer = null; };
  const running = () => !reduced.matches && visible && !document.hidden && holds.size === 0;

  const schedule = () => {
    stop();
    root.classList.toggle('is-paused', !running());
    if (!running()) return;
    startedAt = Date.now();
    timer = setTimeout(() => { remaining = STEP_MS; restartProgress(); show(index + 1); schedule(); }, remaining);
  };

  // Полоса прогресса на активной карточке стартует заново с каждым шагом.
  const restartProgress = () => {
    root.classList.remove('is-cycling');
    void root.offsetWidth;
    if (!reduced.matches) root.classList.add('is-cycling');
  };

  const hold = reason => {
    if (holds.has(reason)) return;
    if (timer !== null) remaining = Math.max(400, remaining - (Date.now() - startedAt));
    holds.add(reason);
    schedule();
  };
  const release = reason => { if (holds.delete(reason)) schedule(); };

  root.addEventListener('mouseenter', () => hold('hover'));
  root.addEventListener('mouseleave', () => release('hover'));
  root.addEventListener('focusin', () => hold('focus'));
  root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) release('focus'); });

  let touchTimer = null;
  const touchHold = () => {
    hold('touch');
    if (touchTimer !== null) clearTimeout(touchTimer);
    touchTimer = setTimeout(() => { touchTimer = null; release('touch'); }, TOUCH_PAUSE_MS);
  };
  track.addEventListener('touchstart', touchHold, {passive: true});
  track.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') touchHold(); });

  // Ручное листание на телефоне: активной становится карточка у левого края ленты.
  let scrollTimer = null;
  track.addEventListener('scroll', () => {
    if (!phone.matches) return;
    if (scrollTimer !== null) clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      scrollTimer = null;
      const nearest = cards.reduce((best, card, i) => Math.abs(card.offsetLeft - track.offsetLeft - track.scrollLeft) < Math.abs(cards[best].offsetLeft - track.offsetLeft - track.scrollLeft) ? i : best, 0);
      if (nearest !== index) show(nearest, {scroll: false});
    }, 120);
  }, {passive: true});

  dots.forEach((dot, i) => dot.addEventListener('click', () => { remaining = STEP_MS; restartProgress(); show(i); touchHold(); }));

  const syncLayout = () => {
    if (dotsBox) dotsBox.hidden = !phone.matches;
    show(index, {smooth: false});
  };
  phone.addEventListener('change', syncLayout);
  reduced.addEventListener('change', () => { restartProgress(); schedule(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? hold('hidden') : release('hidden')));

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const now = entries.some(entry => entry.isIntersecting);
      if (now === visible) return;
      if (!now && timer !== null) remaining = Math.max(400, remaining - (Date.now() - startedAt));
      visible = now;
      schedule();
    }, {threshold: 0.35}).observe(root);
  } else {
    visible = true;
  }

  root.classList.add('has-owner-cycle');
  syncLayout();
  restartProgress();
  schedule();
})();

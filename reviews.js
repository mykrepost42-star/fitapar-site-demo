(() => {
  'use strict';
  const whenVisible = globalThis.fitaparWhenVisible || ((element, init) => init());
  document.querySelectorAll('[data-review-carousel]').forEach(carousel => {
    whenVisible(carousel, () => {
    if (carousel.dataset.reviewEnhanced === 'true') return;
    const track = carousel.querySelector('[data-review-track]');
    const cards = track ? Array.from(track.children) : [];
    const previous = carousel.querySelector('[data-review-previous]');
    const next = carousel.querySelector('[data-review-next]');
    const range = carousel.querySelector('[data-review-range]');
    const controls = carousel.querySelector('[data-review-controls]');
    if (!cards.length || !previous || !next || !range || !controls) return;
    carousel.dataset.reviewEnhanced = 'true';
    controls.hidden = false;
    let current = 0;
    let intended = null;
    let settleTimer;
    const number = value => String(value).padStart(2, '0');
    const cardLeft = index => cards[index].offsetLeft - cards[0].offsetLeft;
    const visibleCount = () => {
      const width = cards[0].getBoundingClientRect().width;
      const step = cards.length > 1 ? cardLeft(1) : width;
      if (!(step > 0)) return 1;
      const gap = Math.max(0, step - width);
      return Math.max(1, Math.min(cards.length, Math.floor((track.clientWidth + gap + 2) / step)));
    };
    const position = () => {
      const count = visibleCount();
      const step = cards.length > 1 ? cardLeft(1) : cards[0].getBoundingClientRect().width;
      return Math.min(cards.length - count, Math.max(0, Math.round(track.scrollLeft / step)));
    };
    const update = index => {
      current = index;
      const count = visibleCount();
      const end = Math.min(cards.length, index + count);
      range.textContent = `${number(index + 1)}${count > 1 ? '–' + number(end) : ''} из ${cards.length}`;
      previous.disabled = index === 0;
      next.disabled = index >= cards.length - count;
    };
    const go = (index, smooth = true) => {
      intended = Math.min(cards.length - visibleCount(), Math.max(0, index));
      update(intended);
      track.scrollTo({left: cardLeft(intended), behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'});
    };
    const adjacentPage = direction => {
      const count = visibleCount();
      const start = intended ?? position();
      return (direction > 0 ? Math.floor(start / count) + 1 : Math.ceil(start / count) - 1) * count;
    };
    previous.addEventListener('click', () => go(adjacentPage(-1)));
    next.addEventListener('click', () => go(adjacentPage(1)));
    track.addEventListener('keydown', event => {
      if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
      const targets = {ArrowLeft: adjacentPage(-1), ArrowRight: adjacentPage(1), Home: 0, End: cards.length - visibleCount()};
      if (!(event.key in targets)) return;
      event.preventDefault();
      go(targets[event.key]);
    });
    track.addEventListener('scroll', () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => { intended = null; update(position()); }, 120);
    }, {passive: true});
    ['pointerdown', 'touchstart', 'wheel'].forEach(name => track.addEventListener(name, () => { intended = null; }, {passive: true}));
    track.addEventListener('focusin', event => {
      if (event.target === track) return;
      const index = cards.findIndex(card => card.contains(event.target));
      const count = visibleCount();
      if (index >= 0 && (index < current || index >= current + count)) go(Math.floor(index / count) * count, false);
    });
    let oldWidth = track.clientWidth;
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
      if (oldWidth === track.clientWidth) return;
      oldWidth = track.clientWidth;
      const count = visibleCount();
      go(Math.floor(current / count) * count, false);
    }).observe(track);
    update(0);
    });
  });
})();

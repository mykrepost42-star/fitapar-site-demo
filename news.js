// Лента новостей: рубрики, поиск по заголовкам, «Показано N из M», подгрузка порциями. Без JS видны все карточки.
(function (global) {
  'use strict';

  /** Чистая функция: какие карточки показать. */
  function visible(cards, {rubric = 'all', query = '', limit = Infinity} = {}) {
    const q = query.trim().toLowerCase();
    const matching = cards.filter(card => (rubric === 'all' || (rubric === 'video' ? card.video : card.rubric === rubric)) && (!q || card.title.includes(q)));
    return {matching: matching.length, shown: matching.slice(0, limit)};
  }

  function mount(root) {
    const requestedSize = Number(root.dataset.pageSize);
    const pageSize = Number.isInteger(requestedSize) && requestedSize > 0 ? requestedSize : 9;
    const nodes = [...root.querySelectorAll('[data-news-card]')];
    const cards = nodes.map(node => ({node, rubric: node.dataset.rubric, video: node.dataset.newsHasVideo === 'true', title: node.dataset.title || ''}));
    const filters = root.querySelector('[data-news-filters]');
    const searchRow = root.querySelector('[data-news-search-row]');
    const search = root.querySelector('[data-news-search]');
    const count = root.querySelector('[data-news-count]');
    const more = root.querySelector('[data-news-more]');
    const empty = root.querySelector('[data-news-empty]');
    const grid = root.querySelector('[data-news-grid]');
    // Leave the complete native list intact if this page has only part of the controls.
    if (![filters, searchRow, search, count, more, empty].every(Boolean)) return false;
    const state = {rubric: 'all', query: '', limit: pageSize};
    const storageKey='fitapar:news:'+(global.location?.pathname||'news');
    try {const saved=JSON.parse(global.sessionStorage?.getItem(storageKey)||'null');if(saved&&[...filters.querySelectorAll('[data-news-filter]')].some(b=>b.dataset.newsFilter===saved.rubric)){state.rubric=saved.rubric;state.query=String(saved.query||'').slice(0,200);state.limit=Math.max(pageSize,Math.min(nodes.length,Number(saved.limit)||pageSize));search.value=state.query;}}catch{}

    function render() {
      try{global.sessionStorage?.setItem(storageKey,JSON.stringify(state));}catch{}
      const result = visible(cards, state);
      const positions = new Map(result.shown.map((card, index) => [card, index]));
      for (const card of cards) {
        const position = positions.get(card);
        card.node.hidden = position === undefined;
        card.node.classList.toggle('news-card--featured', position === 0);
        card.node.classList.toggle('news-card--support', position === 1 || position === 2);
      }
      if (grid) grid.dataset.visibleCount = String(result.shown.length);
      count.textContent = `Показано ${result.shown.length} из ${result.matching}`;
      more.hidden = result.shown.length >= result.matching;
      empty.hidden = result.matching > 0;
      for (const button of filters.querySelectorAll('[data-news-filter]')) button.setAttribute('aria-pressed', String(button.dataset.newsFilter === state.rubric));
    }

    filters.hidden = false; searchRow.hidden = false;
    filters.addEventListener('click', event => {
      const button = event.target.closest('[data-news-filter]'); if (!button) return;
      Object.assign(state, {rubric: button.dataset.newsFilter, limit: pageSize}); render();
    });
    search.addEventListener('input', () => { Object.assign(state, {query: search.value, limit: pageSize}); render(); });
    more.addEventListener('click', () => { state.limit += pageSize; render(); });
    render();
    return true;
  }


  // Use only a counter already installed by the site. This module loads no tracker.
  function goal(name, params) {
    const sent = new Set();
    for (const key of Object.keys(global)) {
      if (!/^yaCounter\d+$/.test(key) || typeof global[key]?.reachGoal !== 'function') continue;
      try { global[key].reachGoal(name, params); sent.add(key.slice(9)); } catch {}
    }
    if (typeof global.ym === 'function' && Array.isArray(global.ym.a)) {
      for (const call of global.ym.a.slice()) {
        const [id, command] = Array.from(call);
        if (command !== 'init' || !/^\d+$/.test(String(id)) || sent.has(String(id))) continue;
        try { global.ym(id, 'reachGoal', name, params); sent.add(String(id)); } catch {}
      }
    }
  }
  function mountArticle(article) {
    const slug = article.dataset.newsArticle, end = article.querySelector('[data-news-read-end]');
    let read = false;
    if (end && global.IntersectionObserver) {
      const observer = new global.IntersectionObserver(entries => {
        if (read || !entries.some(entry => entry.isIntersecting)) return;
        read = true; goal('news_read_end', {slug}); observer.disconnect();
      });
      observer.observe(end);
    }
    article.addEventListener('click', event => {
      if (event.target.closest('[data-news-diagnostic]')) goal('news_to_diagnostic', {slug});
      const button = event.target.closest('[data-news-play]'); if (!button) return;
      const holder = button.closest('[data-news-video]'), src = holder?.dataset.videoSrc;
      if (!src || !/^assets\/[A-Za-z0-9_./-]+\.mp4$/.test(src) || src.includes('..')) return;
      const video = document.createElement('video'); video.controls = true; video.playsInline = true; video.preload = 'none'; video.src = src;
      holder.replaceChildren(video); video.focus(); video.play()?.catch(() => {});
    });
  }
  global.FitaparNews = {visible, mount, goal, mountArticle};
  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const article of document.querySelectorAll('[data-news-article]')) { try { mountArticle(article); } catch {} }
    for (const root of document.querySelectorAll('[data-news-hub]')) {
      try { mount(root); } catch { /* Без скрипта лента остаётся полной. */ }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

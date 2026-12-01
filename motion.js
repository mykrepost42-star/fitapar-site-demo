/* Движение сайта ФИТАpar (21.11.2026). Смысл, запуск и запасной вариант каждого эффекта:
 * А. Первый экран (.hero-full): фото чуть оседает при загрузке и медленно сдвигается при прокрутке.
 *    Текст и кнопки доступны сразу. Без JS и при reduced-motion — неподвижный кадр.
 * Б. [data-rise]: карточки по очереди поднимаются и наплывают, когда блок входит в экран (один раз).
 *    Без JS и при reduced-motion карточки видны сразу.
 * В. [data-strip]: фотолента — стрелки, свайп, клавиши ← → на ленте, счётчик. Без автолистания.
 *    Без JS — обычная горизонтальная прокрутка. */
(() => {
  'use strict';
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  // Animate only after intersection; content remains visible without JavaScript.
  if (!still && 'IntersectionObserver' in window) {
    const scenes = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('scene-reveal');
        scenes.unobserve(entry.target);
      }
    }, {threshold: 0.08});
    document.querySelectorAll('.story-head,.story-step,.ai-chain-head,.photo-strip,.solutions-head .media-card').forEach(scene => scenes.observe(scene));
  }

  // А. A separate camera layer keeps scroll translation independent of image zoom.
  for (const hero of document.querySelectorAll('[data-hero-motion]')) {
    const camera = hero.querySelector('[data-hero-camera]');
    const button = hero.querySelector('[data-hero-motion-toggle]');
    if (!camera || !button || still) continue;
    let paused = false;
    let visible = true;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (paused || !visible || document.hidden) return;
      const rect = hero.getBoundingClientRect();
      const shift = Math.min(hero.clientHeight * .08, Math.max(0, -rect.top) * .12);
      camera.style.setProperty('--hero-shift', Math.round(shift) + 'px');
    };
    const schedule = () => {
      if (!paused && visible && !document.hidden && !frame) frame = requestAnimationFrame(update);
    };
    const sync = () => {
      const running = !paused && visible && !document.hidden;
      hero.classList.toggle('is-camera-running', running);
      if (!running && frame) { cancelAnimationFrame(frame); frame = 0; }
      if (running) schedule();
    };
    hero.classList.add('has-camera-motion');
    button.hidden = false;
    button.addEventListener('click', () => {
      paused = !paused;
      button.setAttribute('aria-pressed', String(paused));
      button.textContent = paused ? 'Продолжить движение' : 'Остановить движение';
      sync();
    });
    if ('IntersectionObserver' in window) {
      const visibility = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        sync();
      });
      visibility.observe(hero);
    }
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  // Б. Наплывающие карточки.
  const groups = document.querySelectorAll('[data-rise]');
  if (groups.length && !still && 'IntersectionObserver' in window) {
    root.classList.add('rise-ready');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        [...entry.target.children].forEach((child, index) => child.style.setProperty('--rise-delay', index * 140 + 'ms'));
        entry.target.classList.add('is-risen');
        observer.unobserve(entry.target);
      }
    }, {threshold: 0.2});
    groups.forEach(group => observer.observe(group));
  }

  // В. Фотолента.
  for (const strip of document.querySelectorAll('[data-strip]')) {
    const init = () => {
      if (strip.classList.contains('is-ready')) return;
    const track = strip.querySelector('[data-strip-track]');
    const prev = strip.querySelector('[data-strip-prev]');
    const next = strip.querySelector('[data-strip-next]');
    const count = strip.querySelector('[data-strip-count]');
    if (!track || !track.children.length) return;
    const items = [...track.children];
    const itemWidth = () => items[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);
    const step = direction => track.scrollBy({left: direction * itemWidth(), behavior: still ? 'auto' : 'smooth'});
    const sync = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max;
      if (count) {
        const width = itemWidth() || 1;
        const first = Math.min(items.length, Math.round(track.scrollLeft / width) + 1);
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        const last = Math.max(first, Math.min(items.length, Math.floor((track.scrollLeft + track.clientWidth + gap + 2) / width)));
        count.textContent = (first === last ? first : first + '–' + last) + ' из ' + items.length;
      }
    };
    prev?.addEventListener('click', () => step(-1));
    next?.addEventListener('click', () => step(1));
    track.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
    });
    if (prev || next || count) {
      track.addEventListener('scroll', () => requestAnimationFrame(sync), {passive: true});
      window.addEventListener('resize', sync);
      sync();
    }
    strip.classList.add('is-ready');
    };
    (window.fitaparWhenVisible || ((element, initialize) => initialize()))(strip, init);
  }
})();

// Native controls stay available. Lifecycle pauses do not replace a user's pause intent.
(() => {
  const preference = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('video[data-ambient-video]').forEach(video => {
    video.controls = true;
    video.removeAttribute('autoplay');
    let visible = !('IntersectionObserver' in window);
    let intent = 'auto';
    let expectedPauses = 0;
    let automaticPlay = 0;
    let sequence = 0;
    const stop = () => {
      if (video.paused) return;
      expectedPauses++;
      video.pause();
    };
    const sync = () => {
      const allowed = visible && !document.hidden && intent !== 'pause' && (!preference?.matches || intent === 'play');
      if (!allowed) { stop(); return; }
      if (!video.paused) return;
      const token = ++sequence;
      automaticPlay = token;
      try {
        const attempt = video.play();
        attempt?.catch(() => { if (automaticPlay === token) automaticPlay = 0; });
      } catch { if (automaticPlay === token) automaticPlay = 0; }
    };
    video.addEventListener('play', () => {
      const automatic = automaticPlay !== 0;
      automaticPlay = 0;
      if (!automatic) intent = 'play';
      if (!visible || document.hidden || (automatic && preference?.matches && intent !== 'play')) stop();
    });
    video.addEventListener('pause', () => {
      if (expectedPauses) expectedPauses--;
      else intent = 'pause';
    });
    document.addEventListener('visibilitychange', sync);
    const changePreference = () => {
      if (preference.matches && intent !== 'pause') intent = 'auto';
      sync();
    };
    if (preference?.addEventListener) preference.addEventListener('change', changePreference);
    else preference?.addListener?.(changePreference);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        sync();
      });
      observer.observe(video);
    }
    sync();
  });
})();

/* Card video requests its file only in view; reduced-motion and limited networks keep the photo. */
(() => {
 const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const limited=()=>preference.matches||connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType||'');
 const videos=[...document.querySelectorAll('[data-card-video]')];
 if(!videos.length||!('IntersectionObserver' in window))return;
 const visible=new Set();
 const sync=video=>{
   if(!visible.has(video)||limited()||document.hidden){video.pause();return;}
   const source=video.querySelector('[data-card-video-src]');
   if(source&&!source.src){source.src=source.dataset.cardVideoSrc;video.load();}
   video.play().catch(()=>{});
 };
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);sync(entry.target)}},{threshold:.2});
 videos.forEach(video=>observer.observe(video));
 document.addEventListener('visibilitychange',()=>videos.forEach(sync));
 preference.addEventListener?.('change',()=>videos.forEach(sync));
 connection?.addEventListener?.('change',()=>videos.forEach(sync));
})();

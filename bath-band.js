/* CSS keeps the current frame when a visitor pauses or leaves the section. */
(function (global) {
  'use strict';
  const document = global.document;
  if (!document) return;
  if (global.FitaparBathBands) {global.FitaparBathBands.init(); return;}
  const mounted = new WeakSet();
  function mount(root) {
    if (mounted.has(root)) return;
    if(root.id==='clothing-concept-band'){
      const fitViewport=()=>{
        const width=document.documentElement?.clientWidth||global.innerWidth;
        if(!width||!root.style||!root.getBoundingClientRect)return;
        root.style.setProperty('--band-viewport',width+'px');
        root.style.width=width+'px';
        root.style.marginLeft='0px';root.style.marginRight='0px';
        const offset=root.getBoundingClientRect().left;
        root.style.marginLeft=(-offset)+'px';
        root.style.marginRight=(-offset)+'px';
      };
      fitViewport();global.addEventListener?.('resize',fitViewport);
    }

    const button = root.querySelector('[data-band-toggle]');
    if (!button) return;
    const preference = global.matchMedia?.('(prefers-reduced-motion: reduce)');
    let paused = Boolean(preference?.matches);
    let visible = false;
    function sync() {
      const reduced = Boolean(preference?.matches);
      root.classList.toggle('has-band-motion', !reduced);
      root.classList.toggle('is-running', !reduced && !paused && visible && !document.hidden);
      button.hidden = reduced;
      button.setAttribute('aria-pressed', String(paused));
      button.textContent = paused ? 'Продолжить' : 'Пауза';
      button.setAttribute('aria-label', paused ? 'Продолжить смену банных кадров' : 'Пауза: остановить смену банных кадров');
    }
    button.addEventListener('click', () => {paused = !paused; sync();});
    document.addEventListener('visibilitychange', sync);
    const motionChanged = event => {if (event.matches) paused = true; sync();};
    if (preference?.addEventListener) preference.addEventListener('change', motionChanged);
    else preference?.addListener?.(motionChanged);
    mounted.add(root);
    if (global.IntersectionObserver) {
      const observer = new global.IntersectionObserver(entries => {
        for (const entry of entries) if (entry.target === root) visible = entry.isIntersecting;
        sync();
      });
      observer.observe(root);
    } else {
      const update = () => {
        const rect = root.getBoundingClientRect();
        visible = rect.bottom > 0 && rect.top < (global.innerHeight || document.documentElement.clientHeight);
        sync();
      };
      global.addEventListener('scroll', update, {passive:true});
      global.addEventListener('resize', update);
      update();
    }
    sync();
  }
  function init() {document.querySelectorAll('[data-bath-band]').forEach(mount);}
  global.FitaparBathBands = {init};
  init();
})(typeof window !== 'undefined' ? window : globalThis);

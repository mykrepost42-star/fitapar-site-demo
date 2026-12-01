// Defer layout-reading widgets until near the viewport or before a visitor uses them.
(function (global) {
  'use strict';
  if (global.fitaparWhenVisible) return;
  const entries = new WeakMap();
  const pending = new Set();
  let observer;
  const doc = global.document;
  function run(element) {
    const entry = entries.get(element);
    if (!entry || entry.ready) return;
    entry.ready = true;
    pending.delete(element);
    observer?.unobserve(element);
    element.removeEventListener('focusin', entry.activate, true);
    element.removeEventListener('pointerdown', entry.activate, true);
    const callbacks = [...entry.callbacks];
    entry.callbacks.clear();
    for (const init of callbacks) {
      entry.done.add(init);
      try { init(); } catch (error) { global.setTimeout(() => { throw error; }, 0); }
    }
  }
  function hashTarget() {
    try { return doc?.getElementById(decodeURIComponent((global.location?.hash || '').slice(1))); }
    catch { return null; }
  }
  function matchesHash(element, target) {
    return target && (target === element || element.contains(target) || target.contains(element));
  }
  global.fitaparWhenVisible = function (element, init) {
    if (!element || typeof init !== 'function') return;
    let entry = entries.get(element);
    if (!entry) {
      entry = {ready:false, callbacks:new Set(), done:new Set(), activate:() => run(element)};
      entries.set(element, entry);
      if (typeof global.IntersectionObserver !== 'function') entry.ready = true;
      else {
        pending.add(element);
        element.addEventListener('focusin', entry.activate, true);
        element.addEventListener('pointerdown', entry.activate, {capture:true, passive:true});
        if (!observer) observer = new global.IntersectionObserver(records => {
          for (const record of records) if (record.isIntersecting) run(record.target);
        }, {rootMargin:'1200px'});
        observer.observe(element);
      }
    }
    if (entry.done.has(init) || entry.callbacks.has(init)) return;
    if (entry.ready) { entry.done.add(init); init(); return; }
    entry.callbacks.add(init);
    if (matchesHash(element, hashTarget())) run(element);
  };
  global.addEventListener?.('hashchange', () => {
    if (!pending.size) return;
    const target = hashTarget();
    for (const element of pending) if (matchesHash(element, target)) run(element);
  });
})(typeof window !== 'undefined' ? window : globalThis);

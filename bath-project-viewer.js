/* Local source images only. Frames can be replaced after initialization.
   [data-bath-project-gallery][data-project-title] contains [data-project-frame]
   with data-full-src, data-alt, data-caption and an optional preview <img>.
   Optional data-initial-scale (1–4), data-focus-x/y (0–1) select a detail
   of that same original; they never create a new angle or another image. */
(() => {
  'use strict';
  if (typeof document === 'undefined' || document.querySelector('[data-bath-project-viewer]')) return;
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return;
  dialog.className = 'bath-project-viewer'; dialog.dataset.bathProjectViewer = '';
  dialog.setAttribute('aria-labelledby', 'bath-project-viewer-title');
  const make = (tag, key, text = '') => {
    const node = document.createElement(tag);
    node.dataset['project' + key[0].toUpperCase() + key.slice(1)] = '';
    node.className = 'bath-project-viewer__' + key; node.textContent = text;
    return node;
  };
  const button = (key, text, label, action) => {
    const node = make('button', key, text); node.type = 'button';
    node.setAttribute('aria-label', label); node.addEventListener('click', action); return node;
  };
  const header = make('div', 'header'), title = make('h2', 'title'); title.id = 'bath-project-viewer-title';
  const close = button('close', 'Закрыть ×', 'Закрыть просмотр', () => dialog.close());
  header.append(title, close);
  const stage = make('div', 'stage'), image = make('img', 'image'), status = make('p', 'status');
  image.draggable = false; image.decoding = 'async'; status.setAttribute('role', 'status');
  stage.append(image, status);
  const caption = make('p', 'caption'), toolbar = make('div', 'toolbar'), thumbs = make('div', 'thumbs');
  toolbar.setAttribute('role', 'group'); toolbar.setAttribute('aria-label', 'Просмотр фотографии');
  thumbs.setAttribute('role', 'group'); thumbs.setAttribute('aria-label', 'Фотографии и детали проекта');
  const previous = button('previous', '←', 'Предыдущий кадр', () => show(index - 1));
  const next = button('next', '→', 'Следующий кадр', () => show(index + 1));
  const position = make('span', 'position'); position.setAttribute('aria-live', 'polite');
  const zoomOut = button('zoomOut', '−', 'Уменьшить', () => zoom(scale - .5));
  const zoomIn = button('zoomIn', '+', 'Увеличить', () => zoom(scale + .5));
  const zoomLevel = make('output', 'zoomLevel'); zoomLevel.setAttribute('aria-live', 'polite');
  const reset = button('reset', 'Сбросить', 'Показать весь кадр', () => resetView());
  const original = make('a', 'original', 'Полный кадр ↗'); original.target = '_blank'; original.rel = 'noopener noreferrer';
  toolbar.append(previous, position, next, zoomOut, zoomLevel, zoomIn, reset, original);
  dialog.append(header, stage, caption, toolbar, thumbs); document.body.append(dialog);

  let frames = [], index = 0, opener, gallery, overflow = '', ready = false, pendingInitial = false;
  let scale = 1, pan = {x:0, y:0}, gesture = null;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const number = (value, fallback, min, max) => value == null || String(value).trim() === '' || !Number.isFinite(Number(value)) ? fallback : clamp(Number(value), min, max);
  const localImage = value => {
    if (!value) return '';
    try {
      const url = new URL(value, document.baseURI), base = new URL(document.baseURI);
      return ['http:', 'https:', 'file:'].includes(url.protocol) && url.origin === base.origin && /\.(?:webp|png|jpe?g|avif|svg)$/i.test(url.pathname) ? value : '';
    } catch { return ''; }
  };
  const fitted = () => {
    const rect = stage.getBoundingClientRect();
    const ratio = image.naturalWidth > 0 && image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : rect.width / rect.height;
    return {rect, width:Math.min(rect.width, rect.height * ratio), height:Math.min(rect.height, rect.width / ratio)};
  };
  function draw() {
    const {rect, width, height} = fitted();
    const limitX = Math.max(0, (width * scale - rect.width) / 2), limitY = Math.max(0, (height * scale - rect.height) / 2);
    const bounded = (value, limit) => Math.round(clamp(value, -limit, limit) * 1000) / 1000;
    pan = {x:bounded(pan.x, limitX), y:bounded(pan.y, limitY)};
    image.style.transform = 'translate(' + pan.x + 'px, ' + pan.y + 'px) scale(' + scale + ')';
    stage.classList.toggle('is-zoomed', scale > 1);
    zoomLevel.textContent = Math.round(scale * 100) + '%';
    zoomOut.disabled = !ready || scale <= 1; zoomIn.disabled = !ready || scale >= 4; reset.disabled = !ready;
  }
  function endGesture() { gesture = null; stage.classList.toggle('is-dragging', false); }
  function resetView() { endGesture(); pendingInitial = false; scale = 1; pan = {x:0, y:0}; draw(); }
  function zoom(value, x, y) {
    if (!ready) return;
    endGesture();
    const rect = stage.getBoundingClientRect(), nextScale = clamp(value, 1, 4), factor = nextScale / scale;
    const dx = Number.isFinite(x) ? x - rect.left - rect.width / 2 : 0;
    const dy = Number.isFinite(y) ? y - rect.top - rect.height / 2 : 0;
    pan = {x:(pan.x - dx) * factor + dx, y:(pan.y - dy) * factor + dy}; scale = nextScale;
    if (scale === 1) pan = {x:0, y:0}; draw();
  }
  function loaded() {
    if (!dialog.open || !frames.length || !image.naturalWidth || !image.naturalHeight) return;
    ready = true; image.hidden = false; status.hidden = true;
    if (pendingInitial) {
      const frame = frames[index], fit = fitted(); scale = frame.scale;
      pan = {x:(.5 - frame.focusX) * fit.width * scale, y:(.5 - frame.focusY) * fit.height * scale};
      pendingInitial = false;
    }
    draw();
  }
  image.addEventListener('load', loaded);
  image.addEventListener('error', () => {
    ready = false; image.hidden = true; resetView();
    status.textContent = 'Изображение не загрузилось. Можно открыть оригинал или выбрать другой кадр.'; status.hidden = false;
  });
  function show(value) {
    if (!frames.length) return;
    index = (value + frames.length) % frames.length;
    endGesture(); ready = false; pendingInitial = true; scale = 1; pan = {x:0, y:0}; draw();
    const frame = frames[index];
    caption.textContent = frame.caption; caption.hidden = !frame.caption;
    position.textContent = (index + 1) + ' / ' + frames.length;
    previous.disabled = next.disabled = frames.length < 2;
    [...thumbs.children].forEach((node, i) => node.setAttribute('aria-pressed', String(i === index)));
    thumbs.children[index]?.scrollIntoView?.({block:'nearest', inline:'nearest'});
    original.href = frame.src; image.alt = frame.alt; image.hidden = true;
    status.textContent = 'Загрузка изображения…'; status.hidden = false; image.src = frame.src;
    if (image.complete) loaded();
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-project-frame]'), container = trigger?.closest('[data-bath-project-gallery]');
    if (!container || trigger.disabled || dialog.open || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const choices = [...container.querySelectorAll('[data-project-frame]')].filter(node => !node.disabled && node.closest('[data-bath-project-gallery]') === container).map(node => {
      const preview = node.querySelector('img');
      return {trigger:node, src:localImage(node.dataset.fullSrc), thumbnail:localImage(preview?.getAttribute('src') || preview?.src), alt:node.dataset.alt || preview?.alt || '', caption:node.dataset.caption || '', scale:number(node.dataset.initialScale,1,1,4), focusX:number(node.dataset.focusX,.5,0,1), focusY:number(node.dataset.focusY,.5,0,1)};
    }).filter(frame => frame.src);
    const selected = choices.findIndex(frame => frame.trigger === trigger);
    if (selected < 0) return;
    event.preventDefault(); frames = choices; opener = trigger; gallery = container;
    title.textContent = container.dataset.projectTitle || 'Пример бани';
    thumbs.replaceChildren(...frames.map((frame, i) => {
      const node = button('thumb', '', frame.caption || frame.alt || 'Кадр ' + (i + 1), () => show(i));
      const preview = document.createElement('img'); preview.src = frame.thumbnail || frame.src; preview.alt = ''; preview.loading = 'lazy';
      preview.style.objectPosition = (frame.focusX * 100) + '% ' + (frame.focusY * 100) + '%';
      node.append(preview); return node;
    }));
    thumbs.hidden = frames.length < 2;
    overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    dialog.showModal(); show(selected); close.focus();
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); if (scale > 1) resetView(); else dialog.close(); });
  dialog.addEventListener('close', () => {
    endGesture(); ready = false; frames = []; image.removeAttribute('src'); thumbs.replaceChildren();
    document.body.style.overflow = overflow;
    const target = opener?.isConnected ? opener : gallery?.querySelector('[data-project-frame]');
    if (target?.isConnected) target.focus({preventScroll:true});
  });
  dialog.addEventListener('keydown', event => {
    if (event.target.matches?.('input,textarea,select,[contenteditable="true"]')) return;
    if (['+', '=', '-', '0', 'r', 'R'].includes(event.key)) {
      event.preventDefault(); if (['0','r','R'].includes(event.key)) resetView(); else zoom(scale + (event.key === '-' ? -.5 : .5)); return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      if (scale > 1) {
        event.preventDefault(); const rect = stage.getBoundingClientRect();
        pan.x += event.key === 'ArrowLeft' ? Math.max(40, rect.width * .12) : event.key === 'ArrowRight' ? -Math.max(40, rect.width * .12) : 0;
        pan.y += event.key === 'ArrowUp' ? Math.max(40, rect.height * .12) : event.key === 'ArrowDown' ? -Math.max(40, rect.height * .12) : 0; draw();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); show(index + (event.key === 'ArrowRight' ? 1 : -1)); }
    }
    if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); show(event.key === 'Home' ? 0 : frames.length - 1); }
  });
  stage.addEventListener('dblclick', event => zoom(scale > 1 ? 1 : 2, event.clientX, event.clientY));
  stage.addEventListener('pointerdown', event => {
    if (!ready || scale <= 1 || event.isPrimary === false || event.button > 0) return;
    gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, panX:pan.x, panY:pan.y};
    try { stage.setPointerCapture(event.pointerId); } catch { /* Pointer may already have ended. */ }
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id || scale <= 1) return;
    event.preventDefault(); stage.classList.toggle('is-dragging', true);
    pan = {x:gesture.panX + event.clientX - gesture.x, y:gesture.panY + event.clientY - gesture.y}; draw();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type, event => { if (gesture?.id === event.pointerId) endGesture(); });
  window.addEventListener('resize', () => { if (dialog.open) { endGesture(); draw(); } });
})();

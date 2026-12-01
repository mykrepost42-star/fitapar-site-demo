// Фотоальбомы «Жогово»: обложка → просмотр всех фото события. Стрелки, свайп, клавиши ←/→, Esc, увеличение.
(function () {
  'use strict';
  const dialog = document.querySelector('[data-album-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('[data-album-image]');
  const title = dialog.querySelector('[data-album-title]');
  const position = dialog.querySelector('[data-album-position]');
  const zoom = dialog.querySelector('[data-album-zoom]');
  const stage = dialog.querySelector('[data-album-stage]');
  let photos = [], index = 0, opener = null;

  function readPhotos(id) {
    const node = document.querySelector(`[data-album-photos="${CSS.escape(id)}"]`);
    try { const list = JSON.parse(node?.textContent || '[]'); return Array.isArray(list) ? list.filter(item => typeof item?.src === 'string') : []; } catch { return []; }
  }

  function setZoom(on, x = 50, y = 50) {
    stage.classList.toggle('is-zoomed', on);
    image.style.transformOrigin = on ? `${x}% ${y}%` : '';
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? 'Уменьшить' : 'Увеличить';
  }

  function show(next) {
    index = (next + photos.length) % photos.length;
    const photo = photos[index];
    image.src = photo.src; image.alt = photo.alt || ''; image.width = photo.width; image.height = photo.height;
    position.textContent = `${index + 1} / ${photos.length}`;
    setZoom(false);
    const ahead = photos[(index + 1) % photos.length];
    if (ahead) { const preload = new Image(); preload.src = ahead.src; }
  }

  document.addEventListener('click', event => {
    const card = event.target.closest?.('[data-album]');
    if (!card) return;
    photos = readPhotos(card.dataset.album);
    if (!photos.length) return;
    opener = card;
    title.textContent = card.querySelector('.zh-album-title')?.textContent || 'Фотоальбом';
    show(0);
    dialog.showModal();
    dialog.querySelector('[data-album-next]')?.focus();
  });
  dialog.addEventListener('click', event => {
    const target = event.target;
    if (target.closest('[data-album-next]')) show(index + 1);
    else if (target.closest('[data-album-prev]')) show(index - 1);
    else if (target.closest('[data-album-close]')) dialog.close();
    else if (target.closest('[data-album-zoom]')) setZoom(!stage.classList.contains('is-zoomed'));
    else if (target === image) {
      const rect = image.getBoundingClientRect();
      setZoom(!stage.classList.contains('is-zoomed'), ((event.clientX - rect.left) / rect.width) * 100, ((event.clientY - rect.top) / rect.height) * 100);
    } else if (target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); show(index + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(index - 1); }
  });
  let startX = null, startY = null;
  stage.addEventListener('pointerdown', event => { startX = event.clientX; startY = event.clientY; });
  stage.addEventListener('pointerup', event => {
    if (startX === null || stage.classList.contains('is-zoomed')) { startX = null; return; }
    const dx = event.clientX - startX, dy = event.clientY - startY; startX = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  });
  dialog.addEventListener('close', () => { setZoom(false); opener?.focus({preventScroll: true}); });
}());

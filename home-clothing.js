// Home clothing gallery: direct mouse dragging and scroll progress.
// Touch swipes and the shared motion.js arrow/keyboard behavior stay native.
(() => {
  'use strict';
  const gallery = document.getElementById('clothing-in-company');
  const track = gallery && gallery.querySelector('[data-strip-track]');
  if (!track) return;
  const init = () => {
    if (track.classList.contains('is-draggable')) return;
  const progress = gallery.querySelector('[data-look-progress]');
  const threshold = 8;
  let gesture = null;
  let suppressClick = false;
  let suppressionTimer = null;

  const updateProgress = () => {
    if (!progress) return;
    const range = Math.max(0, track.scrollWidth - track.clientWidth);
    const value = range ? Math.max(0, Math.min(1, track.scrollLeft / range)) : 1;
    progress.style.setProperty('--look-progress', String(value));
  };

  const clearSuppression = () => {
    suppressClick = false;
    if (suppressionTimer !== null) clearTimeout(suppressionTimer);
    suppressionTimer = null;
  };

  const finish = event => {
    if (!gesture || (event.type !== 'blur' && event.pointerId !== gesture.id)) return;
    const ended = gesture;
    gesture = null;
    if (ended.moved) {
      track.style.scrollSnapType = ended.snap;
      track.style.scrollBehavior = ended.behavior;
      track.style.userSelect = ended.select;
      track.classList.remove('is-dragging');
      try {
        if (track.hasPointerCapture && track.hasPointerCapture(ended.id)) {
          track.releasePointerCapture(ended.id);
        }
      } catch {
        // A detached element or a browser cancellation may already release capture.
      }
    }
    clearSuppression();
    if (ended.moved && event.type === 'pointerup') {
      suppressClick = true;
      // A mouse click follows pointerup in the same task. Do not block a later click.
      suppressionTimer = setTimeout(clearSuppression, 0);
    }
    updateProgress();
  };

  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.isPrimary === false) return;
    if (track.scrollWidth <= track.clientWidth) return;
    if (gesture) finish({type:'blur'});
    clearSuppression();
    gesture = {
      id:event.pointerId, x:event.clientX, y:event.clientY, left:track.scrollLeft,
      moved:false, snap:track.style.scrollSnapType,
      behavior:track.style.scrollBehavior, select:track.style.userSelect
    };
    // Capturing here would retarget an ordinary image-link click to the track.
  });

  window.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (event.buttons !== undefined && !(event.buttons & 1)) {
      finish({type:'pointercancel',pointerId:event.pointerId});
      return;
    }
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.moved) {
      if (Math.abs(dy) >= threshold && Math.abs(dy) > Math.abs(dx)) {
        finish({type:'pointercancel',pointerId:event.pointerId});
        return;
      }
      if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return;
      gesture.moved = true;
      track.style.scrollSnapType = 'none';
      track.style.scrollBehavior = 'auto';
      track.style.userSelect = 'none';
      track.classList.add('is-dragging');
      try {
        if (track.setPointerCapture) track.setPointerCapture(gesture.id);
      } catch {
        // Window listeners still complete the gesture if capture is unavailable.
      }
    }
    if (event.cancelable !== false) event.preventDefault();
    const range = Math.max(0, track.scrollWidth - track.clientWidth);
    track.scrollLeft = Math.max(0, Math.min(range, gesture.left - dx));
    updateProgress();
  }, {passive:false});

  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  window.addEventListener('blur', finish);
  track.addEventListener('lostpointercapture', finish);
  track.addEventListener('dragstart', event => {
    if (gesture) event.preventDefault();
  });
  track.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    clearSuppression();
  }, true);
  track.addEventListener('scroll', updateProgress, {passive:true});
  window.addEventListener('resize', updateProgress);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateProgress).observe(track);
  track.classList.add('is-draggable');
  updateProgress();
  };
  (window.fitaparWhenVisible || ((element, initialize) => initialize()))(gallery, init);
})();

/* A prepared image story, with native details as the static fallback. No remote generation. */
(() => {
  'use strict';
  const viewer = document.querySelector('[data-media-viewer]');
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const mount = viewer.querySelector('[data-media-mount]');
  const title = viewer.querySelector('#media-viewer-title');
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let opener, overflow = '', frames = [], index = 0, thumbs = [], counter, full, videoObserver;

  const stopVideos = () => viewer.querySelectorAll('video').forEach(video => video.pause());
  const show = value => {
    if (!frames.length) return;
    index = (value + frames.length) % frames.length;
    stopVideos();
    frames.forEach((frame, i) => {frame.hidden = i !== index;});
    thumbs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    counter.textContent = `${index + 1} из ${frames.length}`;
    const img = frames[index].querySelector('img');
    if (full) {
      full.hidden = !img;
      if (img) full.href = (img.getAttribute('srcset') || '').split(',').pop().trim().split(/\s+/)[0] || img.src;
      else full.removeAttribute('href');
    }
  };

  const open = (card, trigger) => {
    if (viewer.open) return;
    opener = trigger;
    overflow = document.body.style.overflow;
    title.textContent = card.dataset.mediaTitle;
    const content = card.querySelector('[data-media-content]').cloneNode(true);
    content.removeAttribute('data-media-content');
    mount.replaceChildren(content);
    mount.querySelectorAll('img').forEach(img => {img.loading = 'eager';});
    frames = [...mount.querySelectorAll('[data-media-frame]')];
    if (reduce()) {
      frames.filter(frame=>frame.querySelector('video')).forEach(frame=>frame.remove());
      frames=frames.filter(frame=>!frame.querySelector('video'));
    }
    const gallery = mount.querySelector('[data-media-frames]');
    const controls = document.createElement('div');controls.className = 'media-controls';
    const previous = document.createElement('button');previous.type = 'button';previous.textContent = '←';previous.setAttribute('aria-label','Предыдущий кадр');previous.dataset.mediaPrevious = '';
    const next = document.createElement('button');next.type = 'button';next.textContent = '→';next.setAttribute('aria-label','Следующий кадр');next.dataset.mediaNext = '';
    counter = document.createElement('span');counter.setAttribute('aria-live','polite');counter.dataset.mediaCounter = '';
    full = document.createElement('a');full.className = 'text-link';full.textContent = 'Полный снимок ↗';full.target = '_blank';full.rel = 'noopener noreferrer';
    previous.addEventListener('click',()=>show(index-1));next.addEventListener('click',()=>show(index+1));
    controls.append(previous,counter,next,full);
    previous.hidden = next.hidden = frames.length < 2;
    gallery.after(controls);
    const rail = document.createElement('div');rail.className = 'media-thumbs';rail.setAttribute('aria-label','Кадры решения');
    thumbs = frames.map((frame,i)=>{
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',frame.querySelector('figcaption')?.textContent || `Кадр ${i+1}`);
      const photo=frame.querySelector('img');
      if(photo){const image=document.createElement('img');image.src=photo.src;image.alt='';image.loading='lazy';button.append(image);}else button.textContent='Видео';
      button.addEventListener('click',()=>show(i));rail.append(button);return button;
    });
    if(frames.length>1)controls.after(rail);
    if('IntersectionObserver' in window){
      videoObserver = new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)entry.target.pause();}),{threshold:.1});
      viewer.querySelectorAll('video').forEach(video=>{video.muted=true;videoObserver.observe(video);});
    }
    show(0);
    document.body.style.overflow='hidden';
    viewer.returnValue = '';
    viewer.showModal();
    viewer.querySelector('[data-media-close]').focus();
    window.fitaparTrack?.('solution_view',{label:card.dataset.mediaTitle});
  };

  document.querySelectorAll('[data-media-card]').forEach(card=>{
    const trigger=card.querySelector('[data-media-open]');
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.addEventListener('click',event=>{event.preventDefault();open(card,trigger);});
  });
  viewer.querySelector('[data-media-close]').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close();});
  viewer.addEventListener('close',()=>{stopVideos();videoObserver?.disconnect();document.body.style.overflow=overflow;if(viewer.returnValue !== 'brief' && opener?.isConnected)opener.focus({preventScroll:true});});
  viewer.addEventListener('keydown',event=>{
    if(event.target.matches('input,textarea,select,video'))return;
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();show(index+(event.key==='ArrowRight'?1:-1));}
  });
  let start;
  mount.addEventListener('touchstart',event=>{if(event.touches.length===1)start={x:event.touches[0].clientX,y:event.touches[0].clientY};},{passive:true});
  mount.addEventListener('touchend',event=>{
    if(!start||!event.changedTouches.length)return;
    const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)show(index+(dx<0?1:-1));
    start=null;
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVideos();});
})();

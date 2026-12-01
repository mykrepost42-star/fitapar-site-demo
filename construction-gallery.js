(() => {
 const links=[...document.querySelectorAll('[data-construction-photo]')];if(!links.length)return;
 const dialog=document.createElement('dialog');dialog.className='construction-photo-dialog';
 dialog.setAttribute('aria-label','Фотографии направлений строительства');
 dialog.innerHTML='<div class="construction-photo-toolbar"><span data-photo-position></span><button type="button" data-photo-close aria-label="Закрыть фотографию">×</button></div><div class="construction-photo-stage"><img alt=""></div><div class="construction-photo-footer"><button type="button" data-photo-prev aria-label="Предыдущая фотография">←</button><p></p><button type="button" data-photo-next aria-label="Следующая фотография">→</button></div>';
 document.body.append(dialog);const image=dialog.querySelector('img');let index=0,opener=null;
 function show(next){index=(next+links.length)%links.length;const link=links[index];image.src=link.dataset.constructionPhoto;image.alt=link.dataset.constructionAlt;image.className=link.classList.contains('construction-format-photo--renew')?'construction-photo-renew':'';dialog.querySelector('p').textContent=link.dataset.constructionCaption;dialog.querySelector('[data-photo-position]').textContent=(index+1)+' / '+links.length;}
 links.forEach((link,i)=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();opener=link;show(i);dialog.showModal();}));
 dialog.querySelector('[data-photo-close]').addEventListener('click',()=>dialog.close());
 dialog.querySelector('[data-photo-prev]').addEventListener('click',()=>show(index-1));
 dialog.querySelector('[data-photo-next]').addEventListener('click',()=>show(index+1));
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));}});
 dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));
})();

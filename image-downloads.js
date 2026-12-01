(() => {
 const node=document.querySelector('[data-protected-image-data]');if(!node)return;
 let files;try{files=JSON.parse(node.textContent)}catch{return}
 const lookup=src=>{try{return files[new URL(src,location.href).pathname.replace(/^\//,'')]}catch{return null}};
 let scheduled=false;
 function update(){
  scheduled=false;
  document.querySelectorAll('dialog[open]').forEach(dialog=>{
   const images=[...dialog.querySelectorAll('img')].filter(i=>i.getClientRects().length&&!i.closest('[hidden]')).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight);
   const item=images.map(i=>lookup(i.currentSrc||i.src)).find(Boolean);
   let link=dialog.querySelector('[data-dialog-protected-download]');
   if(!item){if(link&&!link.hidden)link.hidden=true;return;}
   if(!link){link=document.createElement('a');link.className='text-link protected-image-download protected-dialog-download';link.dataset.dialogProtectedDownload='';link.textContent='Скачать изображение ФИТАpar';dialog.append(link);}
   if(link.getAttribute('href')!==item.download){link.href=item.download;link.download='ФИТАpar-'+item.id+'.webp';}
   if(link.hidden)link.hidden=false;
  });
 }
 const observer=new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update)}});
 document.querySelectorAll('dialog').forEach(dialog=>observer.observe(dialog,{subtree:true,childList:true,attributes:true,attributeFilter:['open','src','srcset','hidden','class']}));
 update();
})();
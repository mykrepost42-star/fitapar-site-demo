/* One lightweight viewer for the real fan collection. No gallery images load before opening. */
(function (global) {
  'use strict';
  const validId=value=>typeof value==='string'&&/^[a-z0-9-]+$/.test(value);
  function parseFanHash(hash,prefix='bath-fans') {
    let value;try{value=decodeURIComponent(String(hash||'').replace(/^#/,''));}catch{return null;}
    if(!value.startsWith(prefix+'-'))return null;
    value=value.slice(prefix.length+1).replace(/-title$/,'');
    const modelId=['small','large'].find(id=>value===id||value.startsWith(id+'-'));
    if(!modelId)return null;
    const variantId=value.slice(modelId.length).replace(/^-/,'');
    return !variantId||validId(variantId)?{modelId,variantId:variantId||null}:null;
  }
  const filteredPhotos=(variant,view='all')=>(variant?.images||[]).filter(photo=>view==='all'||photo.view===view);
  const nextPhotoIndex=(index,delta,length)=>length?((index+delta)%length+length)%length:0;
  if(typeof module!=='undefined'&&module.exports){module.exports={parseFanHash,filteredPhotos,nextPhotoIndex};return;}
  const document=global.document;if(!document)return;
  if(global.FitaparFans){global.FitaparFans.init();return;}
  const mounted=new WeakSet();
  const motion=()=>global.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
  const safePhoto=photo=>photo&&typeof photo.src==='string'&&/^assets\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpe?g)$/.test(photo.src)&&!photo.src.split('/').includes('..');
  function mount(section) {
    if(mounted.has(section))return;mounted.add(section);
    const dialog=section.querySelector('[data-fan-dialog]');
    if(!dialog||typeof dialog.showModal!=='function'||typeof global.fetch!=='function')return;
    const find=name=>dialog.querySelector('[data-fan-'+name+']');
    const stage=find('dialog-stage'),slides=find('slides'),status=section.querySelector('[data-fan-status]');
    let dataPromise=null,state=null,opener=null,oldOverflow='',token=0,scrollFrame=null,zoomed=false,pendingIndex=null;
    const points=new Map();let gesture=null,pinchStart=0,pinched=false;
    const node=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;return el;};
    async function loadData() {
      if(!dataPromise)dataPromise=global.fetch(section.dataset.fansUrl,{credentials:'same-origin'}).then(response=>{
        if(!response.ok)throw Error('Fan collection is unavailable');return response.json();
      }).then(data=>{
        if(data.schemaVersion!==1||!Array.isArray(data.models)||data.models.length!==2||!Array.isArray(data.views))throw Error('Invalid fan collection');
        for(const model of data.models){if(!validId(model.id)||!model.variants?.length)throw Error('Invalid fan model');for(const variant of model.variants)if(!validId(variant.id)||!variant.images?.length||variant.images.some(photo=>!safePhoto(photo)))throw Error('Invalid fan photographs');}
        return data;
      }).catch(error=>{dataPromise=null;throw error;});
      return dataPromise;
    }
    function hash() {
      if(!state)return;
      const next='#'+section.id+'-'+state.model.id+'-'+state.variant.id;
      if(global.location.hash!==next)global.history.replaceState(global.history.state,'',next);
    }
    function photos(){return state?filteredPhotos(state.variant,state.view):[];}
    function currentImage(){return slides.children[state?.index||0]?.querySelector('img');}
    function setZoom(on) {
      if(!state)return;
      const img=currentImage();if(!img)return;
      const width=img.getBoundingClientRect().width;
      zoomed=Boolean(on);stage.classList.toggle('is-zoomed',zoomed);
      find('zoom').setAttribute('aria-pressed',String(zoomed));find('zoom').textContent=zoomed?'Вернуть в кадр':'Увеличить 2×';
      if(zoomed){
        const photo=photos()[state.index],full=new global.Image();
        full.decoding='async';full.src=photo.fullSrc||photo.src;
        const ready=typeof full.decode==='function'?full.decode():new Promise((resolve,reject)=>{full.onload=resolve;full.onerror=reject;});
        ready.then(()=>{if(zoomed&&currentImage()===img){img.decoding='sync';img.removeAttribute('srcset');img.src=full.src;}}).catch(()=>{});
        img.style.width=Math.max(1,width*2)+'px';img.style.height='auto';
      }
      else{for(const image of slides.querySelectorAll('img')){image.style.removeProperty('width');image.style.removeProperty('height');}for(const frame of slides.children){frame.scrollLeft=0;frame.scrollTop=0;}}
    }
    function loadNearby() {
      const list=photos();if(!list.length)return;
      for(const index of new Set([state.index,nextPhotoIndex(state.index,-1,list.length),nextPhotoIndex(state.index,1,list.length)])){
        const img=slides.children[index]?.querySelector('img'),photo=list[index];if(!img||img.dataset.loaded)return;
        img.dataset.loaded='true';img.alt=photo.alt||state.model.title;img.width=photo.width;img.height=photo.height;img.decoding='async';img.loading='eager';
        if(photo.thumbnailSrc&&photo.thumbnailWidth){img.srcset=photo.thumbnailSrc+' '+photo.thumbnailWidth+'w, '+photo.src+' '+photo.width+'w';img.sizes='(max-width:760px) calc(100vw - 28px), 900px';}
        img.src=photo.src;
      }
    }
    function update() {
      if(!state)return;const list=photos(),photo=list[state.index];
      [...slides.children].forEach((frame,index)=>frame.classList.toggle('is-current',index===state.index));
      find('dialog-count').textContent=(state.index+1)+' / '+list.length;
      find('dialog-prev').disabled=find('dialog-next').disabled=list.length<2;
      find('original').href=photo.fullSrc||photo.src;
      for(const button of find('colors').querySelectorAll('[data-fan-color]'))button.setAttribute('aria-pressed',String(button.dataset.fanColor===state.variant.id));
      for(const button of find('views').querySelectorAll('[data-fan-view]')){button.setAttribute('aria-pressed',String(button.dataset.fanView===state.view));button.disabled=!filteredPhotos(state.variant,button.dataset.fanView).length;}
      find('views').querySelector('[data-fan-all-views]').hidden=state.view==='all';
      loadNearby();
    }
    function renderSlides() {
      setZoom(false);pendingIndex=null;slides.replaceChildren();
      for(const photo of photos()){const frame=node('figure','bath-fan-slide'),inner=node('div','bath-fan-slide-inner'),img=node('img');img.alt=photo.alt||state.model.title;img.width=photo.width;img.height=photo.height;inner.append(img);frame.append(inner);slides.append(frame);}
      slides.scrollLeft=0;state.index=0;update();
    }
    function move(delta) {
      if(!state)return;setZoom(false);state.index=nextPhotoIndex(state.index,delta,photos().length);pendingIndex=state.index;update();
      slides.scrollTo({left:state.index*slides.clientWidth,behavior:motion()});
    }
    function renderChoices(data) {
      const colors=find('colors'),views=find('views');colors.replaceChildren();views.replaceChildren();
      for(const variant of state.model.variants){const button=node('button');button.type='button';button.dataset.fanColor=variant.id;button.setAttribute('aria-pressed','false');const swatch=node('i');swatch.setAttribute('aria-hidden','true');if(/^#[0-9a-f]{6}$/i.test(variant.swatch||''))swatch.style.setProperty('--fan-swatch',variant.swatch);button.append(swatch,document.createTextNode(variant.color));colors.append(button);}
      for(const view of data.views){const button=node('button','',view.label);button.type='button';button.dataset.fanView=view.id;button.setAttribute('aria-pressed','false');views.append(button);}
      const reset=node('button','','Все фото');reset.type='button';reset.dataset.fanAllViews='';reset.hidden=true;views.append(reset);
    }
    async function open(modelId,variantId,trigger,fromHash=false) {
      const request=++token;if(status)status.textContent='';
      try{
        const data=await loadData();if(request!==token)return;
        const model=data.models.find(item=>item.id===modelId),variant=model?.variants.find(item=>item.id===(variantId||model.defaultVariantId));
        if(!model||!variant)return;
        opener=trigger||section.querySelector('[data-fan-open="'+model.id+'"]');
        state={model,variant,view:'all',index:0};find('dialog-title').textContent=model.title;find('add-status').textContent='';renderChoices(data);renderSlides();
        if(!dialog.open){oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();}
        // Layout is available only after showModal; retain the current complete frame.
        slides.scrollLeft=0;find('close').focus({preventScroll:true});if(!fromHash)hash();
      }catch{if(status)status.textContent='Не удалось открыть галерею. Попробуйте ещё раз или откройте полный снимок по ссылке на фотографии.';}
    }
    section.addEventListener('click',event=>{
      const trigger=event.target.closest('[data-fan-open]');if(!trigger||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();open(trigger.dataset.fanOpen,trigger.dataset.fanVariant||null,trigger);
    });
    find('colors').addEventListener('click',event=>{const button=event.target.closest('[data-fan-color]');if(!button||!state)return;const variant=state.model.variants.find(item=>item.id===button.dataset.fanColor);if(!variant)return;state.variant=variant;state.view='all';renderSlides();find('add-status').textContent='';hash();});
    find('views').addEventListener('click',event=>{if(!state)return;const reset=event.target.closest('[data-fan-all-views]'),button=event.target.closest('[data-fan-view]');if(!reset&&(!button||button.disabled))return;state.view=reset?'all':button.dataset.fanView;renderSlides();});
    find('close').addEventListener('click',()=>dialog.close());
    find('dialog-prev').addEventListener('click',()=>move(-1));find('dialog-next').addEventListener('click',()=>move(1));
    find('zoom').addEventListener('click',()=>setZoom(!zoomed));
    find('add').addEventListener('click',async()=>{
      if(!state)return;const choice={type:'fan',id:state.model.id,variantId:state.variant.id,qty:1};
      let added=false;try{added=await global.FitaparSelection?.add(choice);}catch{}
      find('add-status').textContent=added?'Веер добавлен в подборку.':'Подборку пока не удалось открыть. Попробуйте ещё раз.';
    });
    slides.addEventListener('scroll',()=>{
      if(scrollFrame!==null)global.cancelAnimationFrame(scrollFrame);
      scrollFrame=global.requestAnimationFrame(()=>{scrollFrame=null;if(!state||zoomed||!slides.clientWidth)return;if(pendingIndex!==null){if(Math.abs(slides.scrollLeft/slides.clientWidth-pendingIndex)>.02)return;pendingIndex=null;}const index=Math.min(photos().length-1,Math.max(0,Math.round(slides.scrollLeft/slides.clientWidth)));if(index!==state.index){state.index=index;update();}});
    },{passive:true});
    slides.addEventListener('pointerdown',event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      pendingIndex=null;points.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(points.size===1){gesture={id:event.pointerId,x:event.clientX,y:event.clientY};pinched=false;}
      if(points.size===2){const [a,b]=[...points.values()];pinchStart=Math.hypot(a.x-b.x,a.y-b.y);pinched=true;}
    });
    slides.addEventListener('pointermove',event=>{if(!points.has(event.pointerId))return;points.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.size===2&&pinchStart){const [a,b]=[...points.values()];if(Math.hypot(a.x-b.x,a.y-b.y)>pinchStart*1.25&&!zoomed)setZoom(true);}});
    const endPointer=(event,cancelled=false)=>{points.delete(event.pointerId);if(!cancelled&&gesture?.id===event.pointerId&&!pinched&&!zoomed){const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)move(dx<0?1:-1);}if(!points.size){gesture=null;pinchStart=0;pinched=false;}};
    slides.addEventListener('pointerup',event=>endPointer(event));slides.addEventListener('pointercancel',event=>endPointer(event,true));
    slides.addEventListener('wheel',()=>{pendingIndex=null;},{passive:true});
    dialog.addEventListener('keydown',event=>{
      if(!state||event.target.closest('[data-fan-color],[data-fan-view],input,select,textarea'))return;
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}
    });
    dialog.addEventListener('cancel',event=>{if(zoomed){event.preventDefault();setZoom(false);}});
    dialog.addEventListener('close',()=>{token++;setZoom(false);document.body.style.overflow=oldOverflow;state=null;slides.replaceChildren();points.clear();opener?.focus({preventScroll:true});});
    dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});
    const openHash=()=>{const target=parseFanHash(global.location.hash,section.id);if(target)open(target.modelId,target.variantId,null,true);};
    global.addEventListener('hashchange',openHash);openHash();
    global.addEventListener('resize',()=>{if(state){setZoom(false);slides.scrollLeft=state.index*slides.clientWidth;}});
  }
  function redirect(teaser) {
    if(mounted.has(teaser))return;mounted.add(teaser);
    const go=()=>{const target=parseFanHash(global.location.hash,teaser.id);if(target&&teaser.dataset.fanTarget==='odezhda.html')global.location.replace('odezhda.html'+global.location.hash);};
    global.addEventListener('hashchange',go);go();
  }
  function init(){document.querySelectorAll('[data-bath-fans]').forEach(mount);document.querySelectorAll('[data-bath-fans-teaser]').forEach(redirect);}
  global.FitaparFans=Object.freeze({init});init();
})(typeof window!=='undefined'?window:globalThis);

// Правка Нади 24.11.2026: нажатие на фото веера показывает следующий цвет; кружки выбирают цвет.
// 02.12.2026: ссылка «Рассмотреть» у плитки ведёт к выбранному цвету (галерея или якорь на «Одежде»).
if (typeof document !== 'undefined') document.querySelectorAll('[data-fan-cycle]').forEach(cycle => {
  const slides = [...cycle.querySelectorAll('[data-fan-slide]')];
  const swatches = [...cycle.querySelectorAll('[data-fan-swatch]')];
  const colorLabel = cycle.querySelector('[data-fan-color]');
  const link = cycle.closest('.bath-fan-tile')?.querySelector('[data-fan-open],[data-fan-base]');
  if (!slides.length) return;
  let index = 0;
  const show = next => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== index; });
    swatches.forEach((swatch, i) => swatch.setAttribute('aria-pressed', String(i === index)));
    if (colorLabel) colorLabel.textContent = swatches[index]?.dataset.fanLabel || swatches[index]?.getAttribute('aria-label') || '';
    const slide = slides[index];
    if (link && slide) {
      if (link.dataset.fanBase) link.href = link.dataset.fanBase + '-' + slide.dataset.fanVariant;
      else { link.dataset.fanVariant = slide.dataset.fanVariant; if (slide.dataset.fanFull) link.href = slide.dataset.fanFull; }
    }
  };
  cycle.querySelector('[data-fan-next]')?.addEventListener('click', () => show(index + 1));
  swatches.forEach((swatch, i) => swatch.addEventListener('click', () => show(i)));
});

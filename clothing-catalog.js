(function () {
  'use strict';
  // Visual review 25.11.2026: weak masks, tight torso crops and a cropped head detail stay out of the galleries; source records are preserved.
  const galleryExcludedSources = new Set(["assets/clothing-catalogue/photo-ff53ee6bb3bf.webp","assets/clothing-catalogue/photo-6c55edec8899.webp","assets/clothing-catalogue/mail-paninsk-shirt-026-bab3b325.webp","assets/clothing-catalogue/mail-paninsk-shirt-027-d0cf5764.webp","assets/clothing-catalogue/photo-8d7e73be70d7.webp","assets/clothing-catalogue/archive-20261121-dsc09456-a31c22d8-head.webp"]);
  const viewNames = { front: 'Вид спереди', back: 'Вид сзади', side: 'Вид сбоку', detail: 'Деталь', look: 'Образ' };
  const colorHex = value => /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value || '') ? value : '#EFE8DA';
  const documentarySource = value => typeof value === 'string' && /^assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value) ? value : '';
  const purchaseFields = [['sizes', 'Размеры и замеры'], ['care', 'Уход'], ['delivery', 'Доставка'], ['payment', 'Оплата'], ['returns', 'Возврат']];

  const scrollBehavior = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  function initCatalogue(root) {
    const dialog = root.querySelector('[data-catalog-dialog]');
    const payload = root.querySelector('[data-catalog-data]');
    // Native details and direct photograph links remain the working interface here.
    // Если улучшение не запустилось, CSS снова показывает все карточки (см. clothing-catalog.css).
    const keepStatic = () => { root.dataset.enhanced = 'static'; };
    if (!dialog || typeof dialog.showModal !== 'function' || !payload) return keepStatic();
    let decoded;
    try { decoded = JSON.parse(payload.textContent); } catch { return keepStatic(); }
    const manifest = !Array.isArray(decoded) && decoded?.version === 1 && Array.isArray(decoded.products) &&
      /^[a-f0-9]{16}$/.test(decoded.revision || '') &&
      /^assets\/catalogue-data\/[a-z0-9-]+\.json$/.test(decoded.dataSrc || '') &&
      /^assets\/catalogue-data\/[a-z0-9-]+\.js$/.test(decoded.scriptSrc || '') ? decoded : null;
    let products = manifest ? manifest.products : decoded;
    let fullDataReady = !manifest;
    if (!Array.isArray(products)) return keepStatic();
    const byId = new Map(products.map(product => [product.id, product]));
    const cards = [...root.querySelectorAll('[data-catalog-card]')];
    const cardById = new Map(cards.map(card => [card.dataset.catalogCard, card]));
    const renderedCardPhotos = new WeakMap();
    const renderedCardChoices = new WeakMap();
    const selectedColors = new Map(products.map(product => [product.id, (product.variants.find(variant => variant.publicPrice) || product.variants[0])?.id]));
    const selectedViews = new Map(products.map(product => [product.id, 0]));
    const selectedPhotoSources = new Map();
    const find = name => root.querySelector(`[data-${name}]`);
    const nodes = {
      title: find('dialog-title'), description: find('dialog-description'), image: find('dialog-image'),
      position: find('dialog-position'), variants: find('dialog-variants'), thumbs: find('dialog-thumbs'),
      previous: find('dialog-previous'), next: find('dialog-next'), request: find('dialog-request'), archive: find('dialog-archive')
    };
    if (Object.values(nodes).some(node => !node)) return keepStatic();
    const catalogueSelection = {department:'',type:'',material:'',collection:''};
    const compactCards = root.dataset.catalogCompact === 'true';
    let active = null;
    let opener = null;
    let previousOverflow;
    let focusBriefOnClose = false;
    const relatedHistory = [];
    let viewerFilters = null;
    const MIN_CARDS_PER_STEP = 8;
    let cardStep = MIN_CARDS_PER_STEP;
    const moreButton = find('catalog-more');
    // Шаг кратен числу колонок сетки, чтобы последний ряд не оставался с пустым местом.
    function cardsPerStep() {
      const grid = root.querySelector('#catalogue-active-grid');
      const template = grid && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' ? window.getComputedStyle(grid).gridTemplateColumns : '';
      const columns = Math.max(1, String(template || '').split(' ').filter(Boolean).length);
      cardStep = Math.ceil(MIN_CARDS_PER_STEP / columns) * columns;
      return cardStep;
    }
    let shownLimit = cardsPerStep();

    const viewStorageKey='fitapar:catalogue:'+String(window.location?.pathname||'')+':'+(root.id||'clothing');
    try {
      const saved=JSON.parse(window.sessionStorage?.getItem(viewStorageKey)||'null');
      if(saved&&typeof saved==='object'){
        for(const [key,attribute,selector]of [['department','catalogDepartment','[data-catalog-department]'],['type','catalogFilter','[data-catalog-filter]'],['material','catalogKnitMaterial','[data-catalog-knit-material]'],['collection','catalogCollection','[data-catalog-collection]']]){
          const value=saved.filters?.[key];
          if(typeof value==='string'&&[...root.querySelectorAll(selector)].some(button=>button.dataset[attribute]===value))catalogueSelection[key]=value;
        }
        if(Number.isInteger(saved.limit))shownLimit=Math.max(cardStep,Math.min(cards.length,saved.limit));
        for(const [id,value]of Array.isArray(saved.colors)?saved.colors.slice(0,100):[])if(byId.get(id)?.variants.some(v=>v.id===value))selectedColors.set(id,value);
        for(const [id,value]of Array.isArray(saved.views)?saved.views.slice(0,100):[])if(byId.has(id)&&Number.isInteger(value)&&value>=0&&value<1000)selectedViews.set(id,value);
        for(const [id,value]of Array.isArray(saved.photos)?saved.photos.slice(0,100):[])if(byId.has(id)&&documentarySource(value))selectedPhotoSources.set(id,value);
      }
    }catch{}
    function saveCatalogueView(){
      try{window.sessionStorage?.setItem(viewStorageKey,JSON.stringify({filters:catalogueSelection,limit:shownLimit,colors:[...selectedColors],views:[...selectedViews],photos:[...selectedPhotoSources]}))}catch{}
    }
    window.addEventListener?.('pagehide',saveCatalogueView);

    // Filters use the small browse index; complete descriptions and galleries load on intent.
    const loadRegion = find('catalog-load');
    const loadStatus = find('catalog-load-status');
    const retryButton = find('catalog-retry');
    const fallbackLink = find('catalog-load-fallback');
    let loadPromise = null;
    let pendingIntent = null;
    let intentSequence = 0;
    let carrierAttempt = 0;
    let httpAttempt = 0;
    root.dataset.catalogLoadState = fullDataReady ? 'ready' : 'idle';

    function cancelPendingIntent() {
      intentSequence++;
      pendingIntent = null;
      if (loadRegion) loadRegion.hidden = true;
      root.setAttribute('aria-busy', 'false');
    }

    function showLoadState(state, intent) {
      root.dataset.catalogLoadState = state;
      root.setAttribute('aria-busy', String(state === 'loading'));
      const card = cardById.get(intent.id);
      const outside = intent.trigger && !root.contains(intent.trigger);
      const host = outside ? intent.trigger.parentElement : card?.querySelector('.catalogue-card-copy') || card;
      if (loadRegion && host && loadRegion.parentElement !== host) host.append(loadRegion);
      if (loadRegion) loadRegion.hidden = false;
      if (loadStatus) loadStatus.textContent = state === 'error'
        ? (compactCards ? 'Не удалось загрузить карточку. Повторите загрузку или свяжитесь с нами.' : 'Не удалось загрузить карточку. Повторите загрузку или откройте фотографии ниже.')
        : 'Загружаем цвета и фотографии…';
      if (retryButton) { retryButton.hidden = state !== 'error'; retryButton.disabled = state === 'loading'; }
      if (fallbackLink) {
        fallbackLink.hidden = state !== 'error';
        fallbackLink.setAttribute('href', '#clothing-details-' + intent.id);
      }
    }

    function validateFullPayload(value) {
      if (!value || value.version !== 1 || value.revision !== manifest.revision || !Array.isArray(value.products)) throw Error('Invalid catalogue revision');
      // Скрытые на странице модели (архив) пропускаем, остальные сверяем полностью.
      value = {...value, products: value.products.filter(product => byId.has(product?.id))};
      if (value.products.length !== products.length) throw Error('Invalid catalogue revision');
      const ids = new Set();
      for (const product of value.products) {
        const expected = byId.get(product.id);
        if (!expected || ids.has(product.id) || Boolean(product.archived) !== Boolean(expected.archived) || !Array.isArray(product.variants) || product.variants.length !== expected.variants.length) throw Error('Invalid catalogue product');
        if (product.title !== expected.title || product.category !== expected.category || JSON.stringify(product.navigation) !== JSON.stringify(expected.navigation) || Boolean(product.madeToOrder) !== Boolean(expected.madeToOrder) || Boolean(product.sharedGallery) !== Boolean(expected.sharedGallery)) throw Error('Invalid catalogue identity');
        ids.add(product.id);
        const variants = new Set();
        for (const variant of product.variants) {
          const prior = expected.variants.find(item => item.id === variant.id);
          if (!prior || variant.color !== prior.color || variants.has(variant.id) || !Array.isArray(variant.images) || variant.images.length !== prior.photoCount || variant.images.some(photo => !photo || !documentarySource(photo.src))) throw Error('Invalid catalogue variant');
          variants.add(variant.id);
        }
      }
      return value.products;
    }

    function hydrateCatalogue(value) {
      const complete = validateFullPayload(value);
      // A price feed may have arrived while the galleries were loading.
      complete.forEach(product => product.variants.forEach(variant => {
        const prior = byId.get(product.id).variants.find(item => item.id === variant.id);
        if (prior.publicPrice) variant.publicPrice = prior.publicPrice;
        else delete variant.publicPrice;
      }));
      products = complete;
      byId.clear();
      products.forEach(product => byId.set(product.id, product));
      fullDataReady = true;
      cards.forEach(card => { renderedCardPhotos.delete(card); renderedCardChoices.delete(card); });
      applyCatalogueSelection();
      root.dataset.catalogLoadState = 'ready';
      root.setAttribute('aria-busy', 'false');
    }

    function loadFileCarrier() {
      const cached = window.FitaparCatalogueData?.[manifest.revision];
      if (cached) return Promise.resolve(cached);
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.async = true;
        let finished = false;
        let timer;
        const finish = error => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          script.onload = null; script.onerror = null;
          script.remove?.();
          if (error) reject(error);
          else {
            const value = window.FitaparCatalogueData?.[manifest.revision];
            if (value) resolve(value);
            else reject(Error('Missing catalogue carrier'));
          }
        };
        script.onload = () => finish();
        script.onerror = () => finish(Error('Catalogue carrier unavailable'));
        timer = setTimeout(() => finish(Error('Catalogue carrier timeout')), 12000);
        script.src = manifest.scriptSrc + '?v=' + encodeURIComponent(manifest.revision) + '&attempt=' + (++carrierAttempt);
        (document.head || document.body).append(script);
      });
    }

    async function loadHttpPayload() {
      if (typeof fetch !== 'function') throw Error('Fetch unavailable');
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller?.abort(); reject(Error('Catalogue timeout')); }, 12000);
      });
      try {
        return await Promise.race([(async () => {
          const response = await fetch(manifest.dataSrc + '?v=' + encodeURIComponent(manifest.revision), {credentials:'same-origin', cache:++httpAttempt > 1 ? 'reload' : 'force-cache', ...(controller ? {signal:controller.signal} : {})});
          if (!response.ok) throw Error('Catalogue unavailable');
          return response.json();
        })(), timeout]);
      } finally { clearTimeout(timer); }
    }

    function ensureCatalogueData() {
      if (fullDataReady) return Promise.resolve();
      if (!loadPromise) {
        const protocol = window.location?.protocol;
        loadPromise = (protocol === 'file:' ? loadFileCarrier() : ['https:', 'http:'].includes(protocol) ? loadHttpPayload() : Promise.reject(Error('Unsupported catalogue protocol')))
          .then(hydrateCatalogue)
          .catch(error => {
            loadPromise = null;
            if (protocol === 'file:' && window.FitaparCatalogueData) delete window.FitaparCatalogueData[manifest.revision];
            throw error;
          });
      }
      return loadPromise;
    }

    function requestDetails(action, trigger, id) {
      if (fullDataReady) { action(); return; }
      const intent = {action, trigger, id, token:++intentSequence};
      pendingIntent = intent;
      showLoadState('loading', intent);
      ensureCatalogueData().then(() => {
        if (pendingIntent !== intent || intent.token !== intentSequence) return;
        pendingIntent = null;
        if (loadRegion) loadRegion.hidden = true;
        action();
      }).catch(() => {
        if (pendingIntent === intent && intent.token === intentSequence) showLoadState('error', intent);
      });
    }

    fallbackLink?.addEventListener('click', () => {
      if (!pendingIntent) return;
      const card = cardById.get(pendingIntent.id);
      revealLinkedModel('#model-' + pendingIntent.id);
      const details = card?.querySelector('.catalogue-fallback');
      if (details) {
        details.style.display = 'block';
        details.open = true;
      }
      cancelPendingIntent();
      details?.scrollIntoView?.({behavior:scrollBehavior(), block:'start'});
    });


    function showMoreCards() {
      const firstNew = activeMatches()[shownLimit];
      shownLimit += cardsPerStep();
      applyCatalogueSelection();
      firstNew?.querySelector('[data-catalog-open]')?.focus({ preventScroll: true });
    }

    function viewPhotos(product, variant) {
      const department = catalogueSelection.department;
      if (!fullDataReady && variant.browse) {
        const entry = variant.browse[['women','men'].includes(department) ? department : 'all'];
        const photo = variant.images[entry?.cover];
        return photo ? [photo] : [];
      }
      const images=variant.images.filter(photo=>!galleryExcludedSources.has(photo.originalSrc||photo.src));
      const sharedShirtGallery = product.sharedGallery === true && ['wrap-jacket','v-neck-bath-shirt'].includes(product.id);
      if (sharedShirtGallery || !['women','men'].includes(department)) return images;
      const departments = product.navigation?.departments || [];
      return images.filter(photo => Array.isArray(photo.audiences) ? photo.audiences.includes(department) : departments.length === 1 && departments[0] === department).map(photo => {
        const view = photo.presentationByDepartment?.[department];
        return view ? {...photo, kind: viewNames[view.kind] ? view.kind : photo.kind, alt: typeof view.alt === 'string' && view.alt.trim() ? view.alt : photo.alt} : photo;
      });
    }

    function viewVariants(product) {
      if (!['women','men'].includes(catalogueSelection.department)) return product.variants;
      return product.variants.filter(variant => (!fullDataReady && variant.browse ? variant.browse[catalogueSelection.department]?.count : viewPhotos(product, variant).length) || (!(fullDataReady ? variant.images.length : variant.photoCount) && product.navigation?.departments?.length === 1 && product.navigation.departments[0] === catalogueSelection.department));
    }

    function matchesCatalogue(product) {
      const navigation = product.navigation || {};
      return (!catalogueSelection.collection || product.collectionIds?.includes(catalogueSelection.collection)) && (!catalogueSelection.department || navigation.departments?.includes(catalogueSelection.department)) && (!catalogueSelection.type || navigation.type === catalogueSelection.type || product.category === catalogueSelection.type) && (!catalogueSelection.material || navigation.knitMaterial === catalogueSelection.material) && viewVariants(product).length > 0;
    }

    // Активные модели, подходящие под выбор, в порядке на странице (архив не считается).
    function activeMatches() {
      return cards.filter(card => {
        const product = byId.get(card.dataset.catalogCard);
        return product && matchesCatalogue(product);
      });
    }

    // Скрытые карточки (display:none) не загружают фото, поэтому страница весит меньше.
    function updateMoreButton(matched) {
      if (!moreButton) return;
      const rest = Math.max(0, matched.length - shownLimit);
      if (moreButton.hidden !== (rest === 0)) moreButton.hidden = rest === 0;
      const text = `Показать ещё ${Math.min(cardStep, rest)} из ${rest}`;
      if (moreButton.textContent !== text) moreButton.textContent = text;
    }

    function applyCatalogueSelection() {
      saveCatalogueView();
      let visible = 0;
      const matched = activeMatches();
      const overLimit = new Set(moreButton ? matched.slice(shownLimit) : []);
      cards.forEach(card => {
        const product = byId.get(card.dataset.catalogCard), matches = product && matchesCatalogue(product);
        const hidden = !matches || overLimit.has(card);
        if (card.hidden !== hidden) card.hidden = hidden;
        if (matches) {
          if (!hidden) {
            const variants = viewVariants(product);
            const selected = variants.find(variant => variant.id === selectedColors.get(product.id)) || variants.find(variant => variant.publicPrice) || variants[0];
            selectCard(card, product, selected, true);
          }
          visible++;
        }
      });
      updateMoreButton(matched);
      root.querySelectorAll('[data-catalog-department]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.catalogDepartment===catalogueSelection.department));
      root.querySelectorAll('[data-catalog-collection]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.catalogCollection===catalogueSelection.collection));
      const concepts=find('catalog-concepts');if(concepts)concepts.hidden=Boolean(catalogueSelection.department||catalogueSelection.type||catalogueSelection.material||(catalogueSelection.collection&&catalogueSelection.collection!=='transition'));
      root.querySelectorAll('[data-catalog-filter]').forEach(button=>{
        button.setAttribute('aria-pressed',button.dataset.catalogFilter===catalogueSelection.type);
        button.hidden = Boolean(button.dataset.catalogFilter) && !products.some(product=>(!catalogueSelection.department || product.navigation?.departments?.includes(catalogueSelection.department)) && viewVariants(product).length > 0 && (product.navigation?.type===button.dataset.catalogFilter || product.category===button.dataset.catalogFilter));
      });
      root.querySelectorAll('[data-catalog-knit-material]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.catalogKnitMaterial===catalogueSelection.material));
      const knitNote=find('catalog-knit-note'); if(knitNote) knitNote.hidden=!(catalogueSelection.type==='knit-hats'||(catalogueSelection.department==='headwear'&&!catalogueSelection.type));
      const materials = find('catalog-knit-materials'); if(materials) materials.hidden = catalogueSelection.type!=='knit-hats';
      const count = find('catalog-count'); if(count) count.textContent = visible===0&&catalogueSelection.material==='acrylic' ? 'Индивидуальное изготовление по запросу' : 'Моделей в подборке: ' + visible;
      const empty = find('catalog-empty'); if(empty) empty.hidden = visible!==0 || catalogueSelection.material!=='acrylic';
      const archive = find('catalog-archive'); if(archive) {archive.hidden = !products.some(product=>product.archived && matchesCatalogue(product));if(catalogueSelection.collection==='archive'&&!archive.hidden)archive.open=true;}
      const samples = find('catalog-samples');
      if (samples) {
        let sampleCount = 0;
        samples.querySelectorAll('[data-headwear-sample]').forEach(sample => {
          const matches = (!catalogueSelection.collection || catalogueSelection.collection==='headwear') && (!catalogueSelection.department || catalogueSelection.department === 'headwear') &&
            (!catalogueSelection.type || sample.dataset.headwearSampleType === catalogueSelection.type) &&
            (!catalogueSelection.material || sample.dataset.headwearSampleType === 'knit-hats' && sample.dataset.headwearSampleMaterial === catalogueSelection.material);
          sample.hidden = !matches;
          if (matches) sampleCount++;
        });
        samples.hidden = sampleCount === 0;
      }
    }

    function revealLinkedModel(hash) {
      if (typeof hash !== 'string' || !hash.startsWith('#model-')) return;
      let id;
      try { id = decodeURIComponent(hash.slice(7)); } catch { return; }
      const product = byId.get(id);
      const card = cardById.get(id);
      if (!product || !card) return;
      if (!matchesCatalogue(product)) {
        catalogueSelection.department = ''; catalogueSelection.type = ''; catalogueSelection.material = ''; catalogueSelection.collection = '';
        shownLimit = cardsPerStep();
      }
      const position = activeMatches().indexOf(card);
      if (position >= shownLimit) { const step = cardsPerStep(); shownLimit = (Math.floor(position / step) + 1) * step; }
      applyCatalogueSelection();
      const archive = card.closest('[data-catalog-archive]');
      if (archive) archive.open = true;
      card.scrollIntoView({behavior:scrollBehavior(), block:'start'});
    }

    function openLinkedPhotograph(location) {
      if (typeof URLSearchParams !== 'function' || typeof location?.hash !== 'string' || !location.hash.startsWith('#model-')) return;
      const parameters = new URLSearchParams(location.search || '');
      if (parameters.getAll('variant').length !== 1 || parameters.getAll('photo').length !== 1) return;
      let id;
      try { id = decodeURIComponent(location.hash.slice(7)); } catch { return; }
      const product = byId.get(id);
      const variantId = parameters.get('variant');
      const variant = product?.variants.find(item => item.id === variantId);
      const source = parameters.get('photo');
      const card = cardById.get(id);
      if (!variant || !card || !documentarySource(source)) return;
      const hash = location.hash, search = location.search;
      requestDetails(() => {
        if (window.location?.hash !== hash || window.location?.search !== search) return;
        const complete = byId.get(id);
        const color = complete?.variants.find(item => item.id === variantId);
        const photograph = color?.images.find(photo => photo.src === source || photo.originalSrc === source);
        if (!photograph) return;
        selectedColors.set(id, variantId);
        selectedPhotoSources.set(id, photograph.src);
        applyCatalogueSelection();
        openProduct(complete, card.querySelector('[data-catalog-open]') || card);
      }, card, id);
    }

    const cardSizes = zoom => { const z = Math.max(1, Number(zoom) || 1); const f = v => `calc(${v} * ${z.toFixed(2)})`; return `(max-width: 1000px) ${f('50vw')}, ${f('min(32vw, 460px)')}`; };
    // Карточка: миниатюра 600px для узких экранов, полный снимок 1200px для широких и экранов с увеличением.
    function setCardSource(element, photo, frame) {
      if (!photo.thumbnailSrc || photo.thumbnailSrc === photo.src) { element.removeAttribute('srcset'); element.removeAttribute('sizes'); return; }
      element.sizes = cardSizes(frame ? frame.width / 100 : 1);
      element.srcset = photo.thumbnailSrc + ' ' + (photo.thumbnailWidth || 600) + 'w, ' + photo.src + ' ' + (photo.width || 1200) + 'w';
    }

    function setImage(element, photo, thumbnail = false) {
      const placeholder = element === nodes.image ? find('dialog-placeholder') : element.closest('[data-catalog-card]')?.querySelector('[data-card-placeholder]');
      element.hidden = !photo;
      if (placeholder) placeholder.hidden = Boolean(photo);
      if (!photo) {
        element.removeAttribute('src'); element.alt = '';
        element.removeAttribute('data-photo-framed'); element.style.cssText = '';
        return;
      }
      const isCardImage = String(element.className || '').includes('catalogue-card-image');
      // Карточки каталога ниже первого экрана: грузим по мере прокрутки, а не все 29 фото сразу.
      if (isCardImage) { element.loading = 'lazy'; element.decoding = 'async'; }
      // В подробном просмотре изделие показываем целиком: декоративное кадрирование только в карточках.
      // Кадр по разделу (женский/мужской) остаётся: в парном снимке показываем только модель нужного раздела.
      const frame = null; // Whole photographs in every catalogue view; no department crop.
      if (isCardImage && !thumbnail) setCardSource(element, photo, frame);
      if (element === nodes.image && photo.thumbnailSrc && photo.thumbnailSrc !== photo.src) {
        element.sizes = '(max-width: 760px) 100vw, min(50vw, 620px)';
        element.srcset = photo.thumbnailSrc + ' ' + (photo.thumbnailWidth || 600) + 'w, ' + photo.src + ' ' + (photo.width || 1200) + 'w' + (photo.fullSrc && photo.fullWidth > photo.width ? ', ' + photo.fullSrc + ' ' + photo.fullWidth + 'w' : '');
      } else if (element === nodes.image) {
        element.removeAttribute('srcset'); element.removeAttribute('sizes');
      }
      element.src = thumbnail || isCardImage ? (photo.thumbnailSrc || photo.src) : photo.src;
      element.alt = photo.alt; element.width = photo.width; element.height = photo.height;
      if (frame && ['width','height','left','top'].every(key => Number.isFinite(frame[key])) && frame.width > 0 && frame.height > 0) {
        const clip = typeof frame.clip === 'string' && /^(?:polygon|inset)\([0-9.% ,+-]+\)$/.test(frame.clip) ? frame.clip : 'none';
        element.setAttribute('data-photo-framed', '');
        element.style.cssText = '--photo-width:' + frame.width + '%;--photo-height:' + frame.height + '%;--photo-left:' + frame.left + '%;--photo-top:' + frame.top + '%;--photo-clip:' + clip + ';';
      } else { element.removeAttribute('data-photo-framed'); element.style.cssText = ''; }
      // Цвет края снимка закрашивает поля окна, чтобы не было видно границы между фото и рамкой.
      if (photo.frameAnchor) { element.setAttribute('data-photo-edge',photo.frameAnchor); element.style.objectPosition = '50% ' + (photo.frameAnchor === 'bottom' ? '100%' : '50%'); } else element.removeAttribute('data-photo-edge');
      if (isCardImage && element.parentElement?.style) element.parentElement.style.aspectRatio = '';
      if (/^#[0-9A-F]{6}$/i.test(photo.edgeColor || '')) element.style.setProperty('--edge', photo.edgeColor);
    }


    // A short model gallery keeps the existing approved photographs and colour identity.
    const compactGalleries=new Map();
    function cardGallery(product) {
      const variants = viewVariants(product);
      const pools = variants.map(variant => ({variant, photos:viewPhotos(product,variant).filter(photo=>product.id!=='halter-apron'||photo.kind!=='detail')}));
      const cacheKey=product.id+'/'+catalogueSelection.department;
      const cached=compactGalleries.get(cacheKey);
      const gallery = cached ? [...cached] : [], seen = new Set(gallery.map(entry=>entry.photo.originalSrc||entry.photo.src));
      const add = (variant, photo) => {
        const key = photo?.originalSrc || photo?.src;
        if (!photo || seen.has(key) || gallery.length >= 7) return;
        seen.add(key); gallery.push({variant,photo});
      };
      const cover = pool => (pool.variant.preferredCoverImage&&pool.photos.find(photo=>photo.src===pool.variant.preferredCoverImage||photo.originalSrc===pool.variant.preferredCoverImage))
        || pool.photos.find(photo=>photo.kind==='front') || pool.photos.find(photo=>photo.kind==='look') || pool.photos[0];
      const primary=pools[0];
      if(primary){
        add(primary.variant,cover(primary));
        for(const kind of ['back','side','detail'])add(primary.variant,primary.photos.find(photo=>photo.kind===kind));
      }
      for(const pool of pools.slice(1))add(pool.variant,cover(pool));
      for(let n=0;n<Math.max(0,...pools.map(pool=>pool.photos.length));n++)for(const pool of pools)add(pool.variant,pool.photos[n]);
      const source=selectedPhotoSources.get(product.id);
      if(source&&!gallery.some(entry=>entry.photo.src===source)){
        const pool=pools.find(pool=>pool.photos.some(photo=>photo.src===source));
        if(pool){if(gallery.length===7)gallery.pop();add(pool.variant,pool.photos.find(photo=>photo.src===source));}
      }
      compactGalleries.set(cacheKey,gallery);
      return gallery;
    }

    function updateCardGallery(card,product){
      const position=card.querySelector('[data-card-gallery-position]');
      const navigation=card.querySelector('[data-card-gallery-controls]');
      if(!compactCards)return;
      if(navigation)navigation.hidden=false;
      if(!fullDataReady){if(position)position.textContent='Фото';return;}
      const gallery=cardGallery(product);
      const index=Math.max(0,gallery.findIndex(entry=>entry.photo.src===selectedPhotoSources.get(product.id)));
      if(position)position.textContent=gallery.length?(index+1)+' / '+gallery.length:'Фото уточняем';
      card.querySelectorAll('[data-card-cycle]').forEach(button=>{
        if(button.tagName==='BUTTON')button.disabled=gallery.length<2;
      });
    }

    function cycleCard(card,product,direction){
      const gallery=cardGallery(product);
      if(!gallery.length)return;
      const source=selectedPhotoSources.get(product.id);
      const current=Math.max(0,gallery.findIndex(entry=>entry.photo.src===source));
      const next=gallery[(current+direction+gallery.length)%gallery.length];
      selectedPhotoSources.set(product.id,next.photo.src);
      card.dataset.photoBrowsing='true';
      selectCard(card,product,next.variant,true);
    }

    function photoThumbnail(photo) {
      const frame = document.createElement('span'); frame.className = 'catalogue-photo-frame';
      const thumbnail = document.createElement('img');
      // loading задаём до src: иначе браузер скачивает миниатюру сразу, даже в скрытой карточке.
      thumbnail.loading = 'lazy'; thumbnail.decoding = 'async';
      setImage(thumbnail, photo, true); thumbnail.alt = '';
      frame.append(thumbnail); return frame;
    }

    function renderCardViews(card, variant, selectedIndex) {
      const views = card.querySelector('[data-card-views]');
      if (!views) return;
      if (compactCards) { views.hidden = true; views.replaceChildren(); return; }
      if (!fullDataReady) { views.hidden = true; views.replaceChildren(); return; }
      const photos = viewPhotos(byId.get(card.dataset.catalogCard), variant);
      const viewKey = variant.id + '/' + catalogueSelection.department + '/' + photos.map(photo => photo.src).join('|');
      views.hidden = photos.length < 2;
      if (views.hidden) { views.replaceChildren(); views.dataset.variantId = viewKey; return; }
      const indexes = photos.map((_, index) => index);
      const buttons = [...views.querySelectorAll('[data-card-view]')];
      let restoreFocus;
      if (views.dataset.variantId !== viewKey || buttons.length !== indexes.length || indexes.some((index, position) => Number(buttons[position]?.dataset.cardView) !== index)) {
        const focusedIndex = views.contains(document.activeElement) ? document.activeElement.closest('[data-card-view]')?.dataset.cardView : undefined;
        views.replaceChildren(...indexes.map(index => {
          const photo = photos[index];
          const button = document.createElement('button');
          button.type = 'button'; button.className = 'catalogue-card-view'; button.dataset.cardView = String(index);
          button.setAttribute('aria-label', `${viewNames[photo.kind] || 'Фотография'} ${index + 1} – ${variant.color}`);
          const thumbnail = photoThumbnail(photo);
          const label = document.createElement('span'); label.textContent = viewNames[photo.kind] || 'Фотография';
          button.append(thumbnail, label);
          return button;
        }));
        views.dataset.variantId = viewKey;
        if (focusedIndex !== undefined) {
          const replacements = [...views.querySelectorAll('[data-card-view]')];
          restoreFocus = replacements.find(button => button.dataset.cardView === focusedIndex) || replacements.find(button => Number(button.dataset.cardView) === selectedIndex);
        }
      }
      const extra = photos.length - views.querySelectorAll('[data-card-view]').length;
      let more = views.querySelector('[data-card-more]');
      if (extra > 0) {
        if (!more) { more = document.createElement('button'); more.type = 'button'; more.className = 'catalogue-card-more'; more.dataset.cardMore = ''; views.append(more); }
        more.dataset.catalogOpen = card.dataset.catalogCard;
        more.textContent = '+' + extra;
        more.setAttribute('aria-label', `Все фотографии: ${photos.length}`);
      } else if (more) more.remove();
      views.querySelectorAll('[data-card-view]').forEach(button => {
        const pressed = String(Number(button.dataset.cardView) === selectedIndex);
        if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
      });
      restoreFocus?.focus({ preventScroll: true });
    }

    function setCardView(card, product, variant, index) {
      const photos = viewPhotos(product, variant);
      selectedViews.set(product.id, index);
      if (photos[index]) selectedPhotoSources.set(product.id, photos[index].src);
      const key = variant.id + '/' + catalogueSelection.department + '/' + index + '/' + (photos[index]?.src || '');
      if (renderedCardPhotos.get(card) === key) return;
      setImage(card.querySelector('[data-card-image]'), photos[index]);
      const caption = card.querySelector('[data-card-photo-caption]');
      if (caption) {
        caption.textContent = photos[index]?.contextNote || '';
        caption.hidden = !caption.textContent;
      }
      renderCardViews(card, variant, index);
      renderedCardPhotos.set(card, key);
      updateCardGallery(card,product);
    }

    function showPrice(node, product, variant) {
      if (!node) return;
      const price = variant.publicPrice;
      const text = price ? new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(price.amount) + ' ₽' : 'Цена по запросу';
      if (node.textContent !== text) node.textContent = text;
      node.setAttribute('data-price-known', Boolean(price));
      node.title = price?.source || '';
    }

    function showMarketplaceLink(node, product, variant) {
      if (!node) return;
      const url = !product.archived && typeof variant?.wildberriesUrl === 'string' &&
        /^https:\/\/www\.wildberries\.ru\/catalog\/[1-9][0-9]*\/detail\.aspx$/.test(variant.wildberriesUrl) ? variant.wildberriesUrl : '';
      node.hidden = !url;
      if (url) {
        node.setAttribute('href', url);
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else node.removeAttribute('href');
    }

    function selectCard(card, product, variant, preservePhoto = false) {
      selectedColors.set(product.id, variant.id);
      const photos = viewPhotos(product, variant);
      const remembered = preservePhoto ? photos.findIndex(photo => photo.src === selectedPhotoSources.get(product.id)) : -1;
      const preferred = variant.preferredCoverImage ? photos.findIndex(photo => photo.src === variant.preferredCoverImage || photo.originalSrc === variant.preferredCoverImage) : -1;
      const index = remembered >= 0 ? remembered : Math.max(0, preferred);
      setCardView(card, product, variant, index);
      const choiceKey = variant.id + '/' + catalogueSelection.department;
      if (renderedCardChoices.get(card) === choiceKey) return;
      card.querySelector('[data-card-color]').textContent = variant.color;
      const photoCount = card.querySelector('[data-card-photo-count]');
      const countText = 'Фото цвета: ' + (fullDataReady ? variant.images.length : variant.photoCount);
      if (photoCount && photoCount.textContent !== countText) photoCount.textContent = countText;
      showPrice(card.querySelector('[data-card-price]'), product, variant);
      showMarketplaceLink(card.querySelector('[data-card-marketplace]'), product, variant);
      const visibleIds = new Set(viewVariants(product).map(item => item.id));
      card.querySelectorAll('[data-card-variant]').forEach(button => { button.hidden = !visibleIds.has(button.dataset.cardVariant); button.setAttribute('aria-pressed', button.dataset.cardVariant === variant.id); });
      renderedCardChoices.set(card, choiceKey);
    }

    function renderFacts() {
      const facts = find('dialog-facts');
      if (!facts) return;
      const material = String(active.variant.material ?? active.product.material ?? '').trim() || (active.product.archived ? '' : 'уточнить перед заказом');
      const details = active.variant.details ?? active.product.details;
      facts.replaceChildren();
      if (material) {
        const paragraph = document.createElement('p'); paragraph.textContent = `Материал: ${material}`; facts.append(paragraph);
      }
      if (details?.length) {
        const list = document.createElement('ul');
        details.forEach(detail => { const item = document.createElement('li'); item.textContent = detail; list.append(item); });
        facts.append(list);
      }
      const story = active.product.orderStory;
      if (/^novosti-[a-z0-9-]+\.html$/.test(story?.href || '')) {
        const paragraph = document.createElement('p'); paragraph.className = 'catalogue-order-story';
        const link = document.createElement('a'); link.className = 'topic-link';
        link.href = story.href; link.textContent = `${story.label || 'История индивидуального заказа'} ↗`;
        paragraph.append(link); facts.append(paragraph);
      }
      const sample = active.variant.fabricPreview;
      if (!active.product.archived && sample?.kind === 'fabric' && typeof sample.image === 'string' && sample.image.trim()) {
        const disclosure = document.createElement('details'); disclosure.className = 'catalogue-fabric-preview';
        const summary = document.createElement('summary'); summary.textContent = `Фактура ткани: ${sample.name}`;
        const caption = document.createElement('p'); caption.textContent = 'Образец оттенка для подбора. Ткань и цвет конкретного заказа согласуем перед пошивом.';
        const link = document.createElement('a'); link.href = sample.image; link.target = '_blank'; link.rel = 'noopener noreferrer';
        const photo = document.createElement('img'); photo.src = sample.image; photo.alt = sample.alt; photo.width = sample.width; photo.height = sample.height; photo.loading = 'lazy';
        const label = document.createElement('span'); label.textContent = 'Открыть образец крупнее ↗';
        link.append(photo, label); disclosure.append(summary, caption, link); facts.append(disclosure);
      }
      facts.hidden = !facts.children.length;
    }

    function renderDescription() {
      nodes.description.textContent = active.variant.description ?? active.product.description;
    }

    function relatedProducts() {
      return (active?.variant.related?.items || []).flatMap(reference => {
        const product = byId.get(reference.modelId);
        const variant = product?.variants.find(item => item.id === reference.variantId);
        const photo = variant?.images.find(item => item.src === reference.src);
        return product && !product.archived && photo && (product.id !== active.product.id || variant.id !== active.variant.id) ? [{product, variant, photo}] : [];
      });
    }

    function renderRelated() {
      const section = find('dialog-related'), items = find('dialog-related-items');
      if (!section || !items) return;
      const products = relatedProducts();
      section.hidden = !products.length;
      const name = find('dialog-related-name');
      if (name) name.textContent = active.variant.related?.setName || '';
      items.replaceChildren(...products.map(({product, variant, photo}, index) => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'catalogue-related-item'; button.dataset.dialogRelatedItem = String(index);
        button.setAttribute('aria-label', `Рассмотреть: ${product.title}, ${variant.color}`);
        const title = document.createElement('span'); title.className = 'catalogue-related-title'; title.textContent = product.title;
        const color = document.createElement('span'); color.className = 'catalogue-related-color'; color.textContent = variant.color;
        button.append(photoThumbnail(photo), title, color);
        return button;
      }));
      const back = find('dialog-related-back');
      if (back) back.hidden = !relatedHistory.length;
    }

    function openRelated(index) {
      const target = relatedProducts()[index];
      if (!target) return;
      relatedHistory.push({
        product: active.product, variant: active.variant,
        src: active.photos[active.index]?.src, scrollTop: dialog.scrollTop,
        filters: {...catalogueSelection}, returnIndex: index
      });
      // В одном примере есть вещи для гостей и команды. Временно открываем
      // полный каталог; прежний раздел вернётся по кнопке назад или при закрытии.
      catalogueSelection.department = ''; catalogueSelection.type = ''; catalogueSelection.material = '';
      selectedColors.set(target.product.id, target.variant.id);
      selectedPhotoSources.set(target.product.id, target.photo.src);
      applyCatalogueSelection();
      openProduct(target.product, null, true);
      find('dialog-related-back')?.focus({preventScroll:true});
    }

    function returnFromRelated() {
      const previous = relatedHistory.pop();
      if (!previous) return;
      Object.assign(catalogueSelection, previous.filters);
      selectedColors.set(previous.product.id, previous.variant.id);
      if (previous.src) selectedPhotoSources.set(previous.product.id, previous.src);
      applyCatalogueSelection();
      openProduct(previous.product, null, true);
      dialog.scrollTop = previous.scrollTop;
      const buttons = find('dialog-related-items')?.querySelectorAll('[data-dialog-related-item]');
      buttons?.[previous.returnIndex]?.focus({preventScroll:true});
    }

    function renderPurchaseInfo() {
      const info = find('dialog-purchase-info');
      if (!info) return;
      info.replaceChildren();
      if (active.product.archived) return;
      purchaseFields.forEach(([field, label]) => {
        const term = document.createElement('dt'); term.textContent = label;
        const value = active.variant.purchaseInfo?.[field] ?? active.product.purchaseInfo?.[field];
        const description = document.createElement('dd'); description.textContent = String(value ?? '').trim() || 'Уточнить перед заказом';
        info.append(term, description);
      });
    }

    let pressedThumbnail = null;
    function renderImage() {
      setImage(nodes.image, active.photos[active.index]);
      const photo = active.photos[active.index];
      const ratio = photo?.width > 0 && photo?.height > 0 ? photo.width / photo.height : .75;
      nodes.image.parentElement?.style?.setProperty?.('--gallery-photo-ratio', String(ratio));
      const caption = find('dialog-photo-caption');
      if (caption) {
        const note = photo?.contextNote || (photo?.kind === 'detail' ? 'Деталь изделия — крупный план исходной фотографии.' : '');
        const documentary = documentarySource(photo?.documentarySrc);
        caption.replaceChildren();
        caption.textContent = note;
        if (documentary) {
          const link = document.createElement('a');
          link.setAttribute('href', documentary);
          link.setAttribute('target', '_blank');
          link.setAttribute('rel', 'noopener');
          link.textContent = (note ? ' ' : '') + 'Полный рабочий кадр ↗';
          caption.append(link);
        }
        caption.hidden = !note && !documentary;
      }
      dialog.dataset.selectionProduct = active.product.id;
      dialog.dataset.selectionVariant = active.variant.id;
      const add = find('selection-add');
      if (add) add.hidden = Boolean(active.product.archived);
      nodes.position.textContent = active.photos.length ? `${active.index + 1} / ${active.photos.length}` : '';
      nodes.previous.disabled = nodes.next.disabled = active.photos.length < 2;
      const currentThumbnail = nodes.thumbs.children[active.index];
      if (pressedThumbnail !== currentThumbnail) {
        pressedThumbnail?.setAttribute('aria-pressed', false);
        currentThumbnail?.setAttribute('aria-pressed', true);
        pressedThumbnail = currentThumbnail;
      }
      setZoom(false);
      if (fullView) {
        const photo = active.photos[active.index];
        fullView.hidden = !photo;
        if (photo) fullView.href = photo.fullSrc || photo.src;
        else fullView.removeAttribute('href');
      }
      if (zoomButton) zoomButton.disabled = !active.photos.length;
      // Fetch one neighbouring full photograph, never the complete gallery at once.
      const neighbour = active.photos[(active.index + 1) % active.photos.length];
      if (active.photos.length > 1 && neighbour && typeof Image === 'function') {
        const preload = new Image(); preload.decoding = 'async'; preload.src = neighbour.src;
      }
      nodes.variants.querySelectorAll('[data-dialog-variant]').forEach(button => {
        const pressed = String(button.dataset.dialogVariant === active.variant.id);
        if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
      });
      const card = cardById.get(active.product.id);
      if (card) setCardView(card, active.product, active.variant, active.index);
      const availability = find('dialog-availability');
      if (availability) {
        availability.textContent = active.variant.availabilityNote || '';
        availability.hidden = !active.variant.availabilityNote;
      }
      // Complete DOM writes before the native scroll can resolve layout.
      if (currentThumbnail && typeof currentThumbnail.scrollIntoView === 'function' && dialog.open) currentThumbnail.scrollIntoView({block:'nearest', inline:'center', behavior:scrollBehavior()});
    }

    function makeSwatch(variant) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'catalogue-swatch'; button.dataset.dialogVariant = variant.id;
      const dot = document.createElement('span');
      dot.className = 'catalogue-swatch-dot'; dot.style.backgroundColor = colorHex(variant.colorHex); dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span'); label.textContent = variant.color;
      button.append(dot, label);
      return button;
    }

    function renderThumbnails() {
      pressedThumbnail = null;
      nodes.thumbs.replaceChildren(...active.photos.map((photo, index) => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'catalogue-thumbnail'; button.dataset.dialogThumb = String(index);
        button.setAttribute('aria-label', `${viewNames[photo.kind] || 'Фотография'} ${index + 1} – ${active.variant.color}`);
        button.setAttribute('aria-pressed', false);
        const thumbnail = photoThumbnail(photo);
        button.append(thumbnail);
        return button;
      }));
    }

    function chooseDialogColor(variant) {
      active.variant = variant; active.photos = viewPhotos(active.product, variant); active.index = 0;
      const card = cardById.get(active.product.id);
      if (card) selectCard(card, active.product, variant);
      else selectedColors.set(active.product.id, variant.id);
      renderDescription(); renderFacts(); renderPurchaseInfo(); renderThumbnails(); renderImage(); renderRelated();
      showPrice(find('dialog-cost'), active.product, active.variant);
      showMarketplaceLink(find('dialog-marketplace'), active.product, active.variant);
    }

    function openProduct(product, trigger, relatedNavigation = false, restoreFilters = null) {
      const variants = viewVariants(product);
      const variant = variants.find(item => item.id === selectedColors.get(product.id)) || variants[0];
      if (!variant) return;
      const photos = viewPhotos(product, variant);
      const rememberedIndex = Math.max(0, photos.findIndex(photo => photo.src === selectedPhotoSources.get(product.id)));
      active = { product, variant, photos, index: rememberedIndex };
      if (!relatedNavigation) {
        relatedHistory.length = 0;
        viewerFilters = restoreFilters;
        opener = trigger; focusBriefOnClose = false;
      }
      nodes.title.textContent = product.title;
      renderDescription();
      nodes.archive.hidden = !product.archived;
      nodes.request.hidden = Boolean(product.archived);
      nodes.request.textContent = product.madeToOrder && !product.archived ? 'Обсудить индивидуальное изготовление ↗' : 'Уточнить модель и цвет ↗';
      for (const name of ['dialog-order-note', 'dialog-request-hint', 'dialog-cost', 'dialog-purchase-details']) {
        const note = find(name);
        if (note) note.hidden = Boolean(product.archived);
      }
      renderFacts(); renderPurchaseInfo();
      showPrice(find('dialog-cost'), product, variant);
      showMarketplaceLink(find('dialog-marketplace'), product, variant);
      nodes.variants.replaceChildren(...variants.map(makeSwatch));
      renderThumbnails(); renderImage(); renderRelated();
      if (!dialog.open) {
        previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        dialog.showModal();
      }
      dialog.scrollTop = 0;
      root.querySelector('[data-dialog-close]')?.focus();
    }

    const zoomButton = find('dialog-zoom');
    const fullscreenButton = find('dialog-fullscreen');
    let zoomScale = 1;
    let zoomPan = {x:0, y:0};
    let zoomBounds = {minX:0, maxX:0, minY:0, maxY:0};
    const stage = nodes.image.closest?.('.catalogue-gallery-stage');
    const navigation = nodes.previous.parentElement;
    const fullView = stage && navigation ? document.createElement('a') : null;
    if (fullView) {
      fullView.className = 'catalogue-full-view'; fullView.textContent = 'Полный снимок ↗';
      fullView.target = '_blank'; fullView.rel = 'noopener noreferrer';
      fullView.setAttribute('data-dialog-full-view', ''); navigation.append(fullView);
    }
    function panPhoto(x, y) {
      const bounded = (value, min, max) => Math.round(Math.max(min, Math.min(max, value)) * 1000) / 1000;
      zoomPan = {x:bounded(x, zoomBounds.minX, zoomBounds.maxX), y:bounded(y, zoomBounds.minY, zoomBounds.maxY)};
      nodes.image.style.transform = 'translate(' + zoomPan.x + 'px, ' + zoomPan.y + 'px) scale(' + zoomScale + ')';
    }
    function prepareZoom(x, y) {
      const frame = nodes.image.parentElement;
      // Measure the untransformed image box, including an approved department crop.
      nodes.image.style.transform = 'none';
      const rect = frame.getBoundingClientRect(), box = nodes.image.getBoundingClientRect();
      const originX = box.left - rect.left + box.width / 2, originY = box.top - rect.top + box.height / 2;
      const photo = active?.photos[active.index];
      const ratio = photo?.width > 0 && photo?.height > 0 ? photo.width / photo.height : box.width / box.height;
      const framed = nodes.image.getAttribute('data-photo-framed') !== null;
      const width = framed ? box.width : Math.min(box.width, box.height * ratio);
      const height = framed ? box.height : Math.min(box.height, box.width / ratio);
      let left = originX - width / 2, right = originX + width / 2, top = originY - height / 2, bottom = originY + height / 2;
      const clip = framed ? photo?.presentationByDepartment?.[catalogueSelection.department]?.clip || '' : '';
      const inset = clip.match(/^inset\(([-+\d.%\s]+)\)$/);
      const polygon = clip.match(/^polygon\(([-+\d.%\s,]+)\)$/);
      let crop = null;
      if (inset) {
        const values = inset[1].trim().split(/\s+/).map(value => parseFloat(value) / 100);
        if (values.length >= 1 && values.length <= 4 && values.every(Number.isFinite)) {
          const [t, r = t, b = t, l = r] = values; crop = {left:l, right:1-r, top:t, bottom:1-b};
        }
      } else if (polygon) {
        const points = polygon[1].split(',').map(point => point.trim().split(/\s+/).map(value => parseFloat(value) / 100));
        if (points.length >= 3 && points.every(point => point.length === 2 && point.every(Number.isFinite))) crop = {left:Math.min(...points.map(point=>point[0])), right:Math.max(...points.map(point=>point[0])), top:Math.min(...points.map(point=>point[1])), bottom:Math.max(...points.map(point=>point[1]))};
      }
      if (crop) {
        left += width * crop.left; right -= width * (1 - crop.right);
        top += height * crop.top; bottom -= height * (1 - crop.bottom);
      }
      const axis = (origin, start, end, available) => {
        const min = available - (origin + (end - origin) * zoomScale), max = -(origin + (start - origin) * zoomScale);
        // An axis narrower than the viewport stays centred instead of exposing a movable blank edge.
        return min <= max ? [min, max] : [(min + max) / 2, (min + max) / 2];
      };
      const [minX, maxX] = axis(originX, left, right, rect.width), [minY, maxY] = axis(originY, top, bottom, rect.height);
      zoomBounds = {minX, maxX, minY, maxY};
      nodes.image.style.transformOrigin = '50% 50%';
      const percent = value => Math.max(0, Math.min(100, value)) / 100;
      panPhoto((originX - rect.width * percent(x)) * (zoomScale - 1), (originY - rect.height * percent(y)) * (zoomScale - 1));
    }
    function setZoom(on, x = 50, y = 0) {
      zoomScale = on ? Math.max(1.5, zoomScale) : 1;
      if (!zoomButton) return;
      const wasZoomed = zoomButton.getAttribute('aria-pressed') === 'true';
      if (!on && zoomButton.getAttribute('aria-pressed') === 'false') {
        const sizes = dialog.classList?.contains('is-gallery-fullscreen') ? '100vw' : '(max-width: 760px) 100vw, min(50vw, 620px)';
        if (nodes.image.sizes !== sizes) nodes.image.sizes = sizes;
        return;
      }
      const frame = nodes.image.parentElement;
      frame?.classList?.toggle('is-zoomed', on);
      frame?.classList?.toggle('is-panning', false);
      if (on) prepareZoom(x, y);
      else if (nodes.image.style) {
        nodes.image.style.transformOrigin = ''; nodes.image.style.transform = '';
        zoomPan = {x:0, y:0};
      }
      zoomButton.setAttribute('aria-pressed', on);
      zoomButton.textContent = on ? 'Вписать целиком' : 'Увеличить';
      if(typeof zoomLabel !== 'undefined') zoomLabel.textContent=Math.round(zoomScale*100)+'%';
      if (on) {
        nodes.image.sizes = Math.ceil(zoomScale * 100) + 'vw';
        const photo = active?.photos[active.index];
        if (photo?.fullSrc) {
          nodes.image.removeAttribute('srcset');
          nodes.image.src = photo.fullSrc;
        }
      }
      else {
        if (wasZoomed && active) setImage(nodes.image, active.photos[active.index]);
        nodes.image.sizes = dialog.classList?.contains('is-gallery-fullscreen') ? '100vw' : '(max-width: 760px) 100vw, min(50vw, 620px)';
      }
    }
    function setFullscreen(on) {
      dialog.classList?.toggle('is-gallery-fullscreen', on);
      if (fullscreenButton) {
        fullscreenButton.setAttribute('aria-pressed', on);
        fullscreenButton.textContent = on ? 'Вернуться к модели' : 'На весь экран';
      }
      nodes.image.sizes = on ? '100vw' : '(max-width: 760px) 100vw, min(50vw, 620px)';
      setZoom(false);
    }
    function toggleFullscreen() {
      // Keep the modal in the top layer. Fullscreening the document can place
      // the underlying page above the viewer in Chromium browsers.
      setFullscreen(!dialog.classList?.contains('is-gallery-fullscreen'));
    }
    const zoomSteps = document.createElement('span'); zoomSteps.className = 'catalogue-zoom-steps';
    const zoomLabel = document.createElement('output'); zoomLabel.textContent = '100%'; zoomLabel.setAttribute('aria-live','polite');
    for (const [label,delta] of [['−',-.5],['+',.5]]) {
      const button=document.createElement('button'); button.type='button'; button.className='catalogue-zoom-button'; button.textContent=label;
      button.setAttribute('aria-label',delta>0?'Приблизить фотографию':'Отдалить фотографию');
      button.addEventListener('click',()=>{const next=Math.max(1,Math.min(4,zoomScale+delta));zoomScale=next;setZoom(next>1);zoomLabel.textContent=Math.round(zoomScale*100)+'%';});
      zoomSteps.append(button);
    }
    zoomSteps.append(zoomLabel); navigation.append(zoomSteps);
    const zoomHint=document.createElement('span');zoomHint.className='catalogue-zoom-hint';zoomHint.textContent='Двигайте увеличенную фотографию мышью или пальцем.';navigation.append(zoomHint);
    const isZoomed = () => zoomButton?.getAttribute('aria-pressed') === 'true';
    nodes.image.addEventListener?.('load', () => {
      if (scrollBehavior() !== 'auto' && typeof nodes.image.animate === 'function') nodes.image.animate([{opacity:.65},{opacity:1}], {duration:180,easing:'ease-out'});
    });
    const gestureFrame = nodes.image.parentElement;
    nodes.image.draggable = false;
    if (stage && typeof gestureFrame?.addEventListener === 'function') {
      let gesture = null, swiped = false;
      gestureFrame.addEventListener('pointerdown', event => {
        if (event.isPrimary === false || event.button > 0) return;
        gesture = {x:event.clientX, y:event.clientY, pointerId:event.pointerId, panX:zoomPan.x, panY:zoomPan.y}; swiped = false;
        if (typeof gestureFrame.setPointerCapture === 'function' && event.pointerId !== undefined) gestureFrame.setPointerCapture(event.pointerId);
      });
      gestureFrame.addEventListener('pointerup', event => {
        if (!gesture || event.pointerId !== gesture.pointerId) return;
        const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
        if (isZoomed()) {
          panPhoto(gesture.panX + dx, gesture.panY + dy);
          swiped = Math.abs(dx) > 8 || Math.abs(dy) > 8;
          gesture = null; gestureFrame.classList?.toggle('is-panning', false); return;
        }
        gesture = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; movePhoto(dx < 0 ? 1 : -1); }
      });
      gestureFrame.addEventListener('pointercancel', () => { gesture = null; swiped = true; gestureFrame.classList?.toggle('is-panning', false); });
      gestureFrame.addEventListener('click', event => {
        if (swiped) { swiped = false; return; }
        if (!active?.photos.length) return;
        const rect = gestureFrame.getBoundingClientRect();
        setZoom(!isZoomed(), ((event.clientX - rect.left) / rect.width) * 100, ((event.clientY - rect.top) / rect.height) * 100);
      });
      gestureFrame.addEventListener('pointermove', event => {
        if (!isZoomed() || !gesture || event.pointerId !== gesture.pointerId) return;
        const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
        panPhoto(gesture.panX + dx, gesture.panY + dy);
        gestureFrame.classList?.toggle('is-panning', Math.abs(dx) > 2 || Math.abs(dy) > 2);
        event.preventDefault();
      });
    }
    window.addEventListener('resize', () => { if (isZoomed()) setZoom(false); });

    function movePhoto(direction) {
      if (!active || active.photos.length < 2) return;
      active.index = (active.index + direction + active.photos.length) % active.photos.length;
      renderImage();
    }

    function prepareRequest() {
      if (!active || active.product.archived) return;
      const task = document.querySelector('#brief-task');
      if (!task) return;
      const {size, qty} = window.FitaparSelection?.readClothingParameters?.(dialog) ?? {};
      const selection = [
        `Модель: ${active.product.title}. Цвет: ${active.variant.color}.`,
        size ? `Размер: ${size}.` : '',
        qty ? `Количество: ${qty} шт.` : ''
      ].filter(Boolean).join(' ');
      const availability = active.product.madeToOrder
        ? active.product.navigation?.type === 'knit-hats'
          ? 'Прошу обсудить индивидуальное изготовление: форму, вариант вязки, пряжу, размер и цвет. Возможность изготовления, стоимость и сроки прошу уточнить.'
          : 'Прошу обсудить индивидуальное изготовление: форму, размер, материал и цвет. Возможность изготовления, стоимость и сроки прошу уточнить.'
        : 'Наличие ткани и возможность пошива прошу уточнить.';
      const existing = task.value;
      const lines = [existing || 'Банная одежда ФИТАpar.'];
      if (!existing.includes(selection)) lines.push(selection);
      if (!existing.includes(availability)) lines.push(availability);
      const candidate = lines.join('\n\n');
      if (candidate.length > (task.maxLength > 0 ? task.maxLength : 2000)) {
        const status = find('selection-status') || find('dialog-request-hint');
        if (status) status.textContent = 'В обращении уже много текста. Сократите его, затем добавьте выбранную модель. Ваш текст сохранён.';
        return;
      }
      task.value = candidate;
      const topic = document.querySelector('#brief-topic');
      if (topic?.options && [...topic.options].some(option => option.value === 'Банная одежда')) topic.value = 'Банная одежда';
      task.dispatchEvent(new Event('input', { bubbles: true }));
      focusBriefOnClose = true;
      dialog.close();
    }

    root.addEventListener('click', event => {
      const target = event.target;
      if (!target?.closest) return;
      if (retryButton && target.closest('[data-catalog-retry]') === retryButton) {
        if (pendingIntent) requestDetails(pendingIntent.action, pendingIntent.trigger, pendingIntent.id);
        return;
      }

      const cycle = target.closest('[data-card-cycle]');
      if(compactCards&&cycle&&root.contains(cycle)){
        event.preventDefault();
        const card=cycle.closest('[data-catalog-card]'),id=card?.dataset.catalogCard;
        const direction=Number(cycle.dataset.cardCycle)===-1?-1:1;
        if(byId.has(id))requestDetails(()=>cycleCard(card,byId.get(id),direction),cycle,id);
        return;
      }

      const view = target.closest('[data-card-view]');
      if (view && root.contains(view)) {
        const card = view.closest('[data-catalog-card]');
        const product = byId.get(card?.dataset.catalogCard);
        const variant = product?.variants.find(item => item.id === selectedColors.get(product.id));
        const index = Number(view.dataset.cardView);
        if (variant && Number.isInteger(index) && viewPhotos(product, variant)[index]) setCardView(card, product, variant, index);
        return;
      }
      if (moreButton && target.closest('[data-catalog-more]') === moreButton) { showMoreCards(); return; }
      const collection=target.closest('[data-catalog-collection]');
      if(collection&&root.contains(collection)){
        event.preventDefault();cancelPendingIntent();
        catalogueSelection.collection=collection.dataset.catalogCollection;
        catalogueSelection.department='';catalogueSelection.type='';catalogueSelection.material='';
        shownLimit=cardsPerStep();applyCatalogueSelection();find('catalog-filters')?.scrollIntoView?.({behavior:scrollBehavior(),block:'start'});return;
      }
      const concept=target.closest('[data-concept-inquiry]');
      if(concept&&root.contains(concept)){
        const topic=document.querySelector('#brief-topic');
        if(topic?.options&&[...topic.options].some(option=>option.value==='Банная одежда'))topic.value='Банная одежда';
        const task=document.querySelector('#brief-task'),line=`Хочу узнать о старте капсулы «Переход»: ${concept.dataset.conceptInquiry}.`;
        if(task&&!task.value.includes(line)){
          const candidate=[task.value,line].filter(Boolean).join('\n\n');
          if(candidate.length<=(task.maxLength>0?task.maxLength:2000)){task.value=candidate;task.dispatchEvent(new Event('input',{bubbles:true}));}
        }
        return;
      }
      const department = target.closest('[data-catalog-department]');
      if (department && root.contains(department)) {
        cancelPendingIntent();
        catalogueSelection.department = department.dataset.catalogDepartment;
        catalogueSelection.collection = '';
        catalogueSelection.type = ''; catalogueSelection.material = '';
        shownLimit = cardsPerStep(); applyCatalogueSelection(); return;
      }
      const material = target.closest('[data-catalog-knit-material]');
      if (material && root.contains(material)) {
        cancelPendingIntent();
        catalogueSelection.material = material.dataset.catalogKnitMaterial;
        shownLimit = cardsPerStep(); applyCatalogueSelection(); return;
      }
      const filter = target.closest('[data-catalog-filter]');
      if (filter && root.contains(filter)) {
        cancelPendingIntent();
        catalogueSelection.type = filter.dataset.catalogFilter;
        catalogueSelection.collection = '';
        if(catalogueSelection.type && catalogueSelection.department && !products.some(product=>product.navigation?.type===catalogueSelection.type && product.navigation?.departments?.includes(catalogueSelection.department)))catalogueSelection.department='';
        catalogueSelection.material = '';
        shownLimit = cardsPerStep(); applyCatalogueSelection(); return;
      }
      const cardSwatch = target.closest('[data-card-variant]');
      if (cardSwatch && root.contains(cardSwatch)) {
        const card = cardSwatch.closest('[data-catalog-card]');
        const product = byId.get(card?.dataset.catalogCard);
        const variant = product?.variants.find(item => item.id === cardSwatch.dataset.cardVariant);
        if (variant && viewVariants(product).some(item => item.id === variant.id)) requestDetails(() => {
          const complete = byId.get(product.id), color = complete?.variants.find(item => item.id === variant.id);
          if (color && viewVariants(complete).some(item => item.id === color.id)) selectCard(card, complete, color);
        }, cardSwatch, product.id);
        return;
      }
      const trigger = target.closest('[data-catalog-open]');
      if (trigger && root.contains(trigger)) {
        const product = byId.get(trigger.dataset.catalogOpen);
        if (product) { event.preventDefault(); requestDetails(() => {
          const complete=byId.get(product.id),variant=complete?.variants.find(item=>item.id===trigger.dataset.catalogVariant);
          if(variant){selectedColors.set(product.id,variant.id);selectedPhotoSources.delete(product.id);}
          if(!matchesCatalogue(complete)){catalogueSelection.department='';catalogueSelection.type='';catalogueSelection.material='';catalogueSelection.collection='';applyCatalogueSelection();}
          const anchor=trigger.closest('[data-fabric-dialog]')?cardById.get(product.id)?.querySelector('[data-catalog-open]')||trigger:trigger;
          openProduct(complete,anchor);
        }, trigger, product.id); }
        return;
      }
      if (!active || !dialog.open) return;
      const related = target.closest('[data-dialog-related-item]');
      if (related) {
        const index = Number(related.dataset.dialogRelatedItem);
        if (Number.isInteger(index)) openRelated(index);
        return;
      }
      if (target.closest('[data-dialog-related-back]')) { returnFromRelated(); return; }
      const swatch = target.closest('[data-dialog-variant]');
      if (swatch) {
        const variant = active.product.variants.find(item => item.id === swatch.dataset.dialogVariant);
        if (variant && viewVariants(active.product).some(item => item.id === variant.id)) chooseDialogColor(variant);
      } else if (target.closest('[data-dialog-thumb]')) {
        const index = Number(target.closest('[data-dialog-thumb]').dataset.dialogThumb);
        if (Number.isInteger(index) && active.photos[index]) { active.index = index; renderImage(); }
      } else if (target.closest('[data-dialog-next]')) movePhoto(1);
      else if (target.closest('[data-dialog-previous]')) movePhoto(-1);
      else if (target.closest('[data-dialog-zoom]')) setZoom(!isZoomed());
      else if (target.closest('[data-dialog-fullscreen]')) toggleFullscreen();
      else if (target.closest('[data-dialog-close]')) dialog.close();
      else if (target.closest('[data-dialog-request]')) prepareRequest();
    });

    dialog.addEventListener('keydown', event => {
      if (!active?.photos.length) return;
      if (event.target?.closest('[data-dialog-variant], [data-dialog-related-item], [data-dialog-related-back], input, select, textarea, [contenteditable="true"]')) return;
      if (isZoomed() && ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        const rect = nodes.image.parentElement.getBoundingClientRect();
        const dx = event.key === 'ArrowRight' ? -Math.max(40, rect.width * .12) : event.key === 'ArrowLeft' ? Math.max(40, rect.width * .12) : 0;
        const dy = event.key === 'ArrowDown' ? -Math.max(40, rect.height * .12) : event.key === 'ArrowUp' ? Math.max(40, rect.height * .12) : 0;
        panPhoto(zoomPan.x + dx, zoomPan.y + dy); return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault(); movePhoto(event.key === 'ArrowRight' ? 1 : -1);
      }
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault(); active.index = event.key === 'Home' ? 0 : active.photos.length - 1; renderImage();
      }
    });
    dialog.addEventListener('cancel', event => {
      if (isZoomed()) { event.preventDefault(); setZoom(false); }
      else if (dialog.classList?.contains('is-gallery-fullscreen')) { event.preventDefault(); toggleFullscreen(); }
    });
    dialog.addEventListener('close', () => {
      setFullscreen(false);
      const restoreFilters = viewerFilters || relatedHistory[0]?.filters;
      if (restoreFilters) {
        Object.assign(catalogueSelection, restoreFilters);
        applyCatalogueSelection();
      }
      relatedHistory.length = 0; viewerFilters = null;
      document.body.style.overflow = previousOverflow;
      if (focusBriefOnClose) {
        document.querySelector('#contact')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
        document.querySelector('#brief-task')?.focus({ preventScroll: true });
      } else opener?.focus({ preventScroll: true });
      active = null;
    });

    cards.forEach(card => {
      const controls=card.querySelector('[data-card-controls]');
      if(compactCards&&controls&&!controls.querySelector('[data-card-variant]')){
        const product=byId.get(card.dataset.catalogCard);
        controls.replaceChildren(...product.variants.map(variant=>{
          const button=document.createElement('button');button.type='button';button.className='catalogue-swatch';button.dataset.cardVariant=variant.id;
          button.setAttribute('aria-label',variant.color);button.title=variant.color;button.setAttribute('aria-pressed',String(selectedColors.get(product.id)===variant.id));
          const dot=document.createElement('span');dot.className='catalogue-swatch-dot';dot.setAttribute('aria-hidden','true');dot.style.backgroundColor=/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(variant.colorHex||'')?variant.colorHex:'#EFE8DA';button.append(dot);return button;
        }));
      }
      if(controls)controls.hidden = false;
      card.querySelector('[data-static-colors]').hidden = true;
    });
    const filters = find('catalog-filters');
    if (filters) filters.hidden = false;
    const collections = find('catalog-collections'); if(collections)collections.hidden=false;
    const staticNavigation=find('catalog-static-nav'); if(staticNavigation) staticNavigation.hidden=true;
    applyCatalogueSelection();
    root.dataset.enhanced = 'true';
    if(typeof window.dispatchEvent==='function'&&typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('fitapar:catalogue-ready'));
    if (typeof window !== 'undefined') {
      if (typeof window.addEventListener === 'function') window.addEventListener('hashchange', () => { cancelPendingIntent(); revealLinkedModel(window.location?.hash); openLinkedPhotograph(window.location); });
      revealLinkedModel(window.location?.hash);
      openLinkedPhotograph(window.location);
    }
    if (typeof document.addEventListener === 'function') document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (retryButton && !root.contains(retryButton) && event.target?.closest?.('[data-catalog-retry]') === retryButton) {
        event.preventDefault();
        if (pendingIntent) requestDetails(pendingIntent.action, pendingIntent.trigger, pendingIntent.id);
        return;
      }
      const trigger = event.target?.closest?.('[data-catalog-open]');
      if (trigger && !root.contains(trigger)) {
        const product = byId.get(trigger.dataset.catalogOpen);
        const variant = product?.variants.find(item => item.id === trigger.dataset.catalogVariant);
        if (!product || !variant) return;
        event.preventDefault();
        const restoreFilters = {...catalogueSelection};
        const variantId = variant.id, id = product.id;
        const requestedSource = trigger.dataset.catalogPhotoSrc;
        requestDetails(() => {
          const complete = byId.get(id), color = complete?.variants.find(item => item.id === variantId);
          if (!color) return;
          const previousVariant = selectedColors.get(id);
          const requestedPhoto = typeof requestedSource === 'string' && color.images.find(photo => photo.src === requestedSource || photo.originalSrc === requestedSource);
          catalogueSelection.department = ''; catalogueSelection.type = ''; catalogueSelection.material = ''; catalogueSelection.collection = '';
          selectedColors.set(id,variantId);
          if (requestedPhoto) selectedPhotoSources.set(id,requestedPhoto.src);
          else if (previousVariant !== variantId) selectedPhotoSources.delete(id);
          applyCatalogueSelection(); openProduct(complete,trigger,false,restoreFilters);
        }, trigger, id);
        return;
      }
      const link = event.target?.closest?.('a');
      revealLinkedModel(link?.getAttribute('href'));
    });
    // Only the retail feed is public. Failed or incomplete refreshes keep the last valid prices.
    async function refreshPrices() {
      if (document.hidden || typeof fetch !== 'function') return;
      try {
        const response = await fetch('data/catalogue-prices.json', {cache:'no-store', signal:AbortSignal.timeout(8000)});
        if (!response.ok) return;
        const book = await response.json();
        if (book.version !== 1 || book.currency !== 'RUB' || !Array.isArray(book.items)) return;
        const keys = new Set();
        for (const item of book.items) {
          const product = byId.get(item.productId), key = item.productId + '/' + item.variantId;
          if (!product || product.archived || !product.variants.some(v => v.id === item.variantId) || keys.has(key) || typeof item.amount !== 'number' || !Number.isFinite(item.amount) || item.amount < 1 || item.amount > 1000000 || typeof item.source !== 'string') return;
          keys.add(key);
        }
        const prices = new Map(book.items.map(item => [item.productId + '/' + item.variantId, item]));
        products.forEach(product => product.variants.forEach(variant => {variant.publicPrice = prices.get(product.id + '/' + variant.id);}));
        cards.forEach(card => {
          const product = byId.get(card.dataset.catalogCard), variant = product?.variants.find(v => v.id === selectedColors.get(product.id));
          if (variant) showPrice(card.querySelector('[data-card-price]'), product, variant);
        });
        if (active) showPrice(find('dialog-cost'), active.product, active.variant);
      } catch { /* Do not replace a valid price with a network error. */ }
    }
    if (typeof window !== 'undefined' && typeof window.setInterval === 'function') {
      refreshPrices();
      window.setInterval(refreshPrices, 60000);
    }
  }

  function startCatalogue(root){
    const payload=root.querySelector('[data-catalog-data]');
    let manifest;try{manifest=JSON.parse(payload?.textContent||'null');}catch{root.dataset.enhanced='static';return;}
    if(Array.isArray(manifest)||Array.isArray(manifest?.products)){initCatalogue(root);return;}
    const validPath=(value,extension)=>typeof value==='string'&&new RegExp('^assets/catalogue-data/[a-z0-9-]+\\.'+extension+'$').test(value);
    if(manifest?.version!==1||!/^[a-f0-9]{16}$/.test(manifest.revision||'')||!validPath(manifest.dataSrc,'json')||!validPath(manifest.scriptSrc,'js')||!validPath(manifest.browseDataSrc,'json')||!validPath(manifest.browseScriptSrc,'js')){root.dataset.enhanced='static';return;}
    const expected=new Set([...root.querySelectorAll('[data-catalog-card]')].map(card=>card.dataset.catalogCard));
    const region=root.querySelector('[data-catalog-load]'),status=root.querySelector('[data-catalog-load-status]'),retry=root.querySelector('[data-catalog-retry]');
    let promise=null,ready=false,pendingTrigger=null,attempt=0,observer;
    root.dataset.catalogBrowseState='idle';
    function state(value){
      root.dataset.catalogBrowseState=value;root.setAttribute('aria-busy',String(value==='loading'));
      if(region)region.hidden=value==='ready';
      if(status)status.textContent=value==='error'?'Не удалось загрузить каталог. Повторите загрузку; краткие карточки доступны ниже.':value==='loading'?'Загружаем цвета и разделы коллекции…':'';
      if(retry)retry.hidden=value!=='error';
    }
    function validate(value){
      if(value?.version!==1||value.revision!==manifest.revision||!Array.isArray(value.products))throw Error('Invalid browse revision');
      // 24.11.2026: в данных могут быть модели, скрытые на странице (архив). Берём только показанные карточки.
      value={...value,products:value.products.filter(product=>expected.has(product?.id))};
      if(value.products.length!==expected.size)throw Error('Invalid browse revision');
      const ids=new Set();
      for(const product of value.products){
        if(!expected.has(product.id)||ids.has(product.id)||!Array.isArray(product.variants)||!product.variants.length||typeof product.title!=='string'||typeof product.category!=='string'||!Array.isArray(product.navigation?.departments)||typeof product.navigation?.type!=='string'||!Array.isArray(product.collectionIds))throw Error('Invalid browse product');
        ids.add(product.id);
        const variants=new Set();
        for(const variant of product.variants){
          if(!/^[a-z0-9-]+$/.test(variant.id||'')||variants.has(variant.id)||typeof variant.color!=='string'||!Number.isInteger(variant.photoCount)||variant.photoCount<0||!Array.isArray(variant.images)||variant.images.some(photo=>!documentarySource(photo?.src)))throw Error('Invalid browse variant');
          variants.add(variant.id);
          for(const department of ['all','women','men']){const entry=variant.browse?.[department];if(!Number.isInteger(entry?.count)||entry.count<0||!Number.isInteger(entry.cover)||entry.cover< -1||entry.cover>=variant.images.length)throw Error('Invalid browse cover');}
        }
      }
      return value.products;
    }
    function carrier(){
      const cached=window.FitaparBrowseData?.[manifest.revision];if(cached)return Promise.resolve(cached);
      return new Promise((resolve,reject)=>{
        const script=document.createElement('script');let finished=false,timer;
        const finish=error=>{if(finished)return;finished=true;clearTimeout(timer);script.onload=null;script.onerror=null;script.remove?.();const value=window.FitaparBrowseData?.[manifest.revision];if(error)reject(error);else if(value)resolve(value);else reject(Error('Missing browse carrier'));};
        script.async=true;script.onload=()=>finish();script.onerror=()=>finish(Error('Browse carrier unavailable'));
        timer=setTimeout(()=>finish(Error('Browse carrier timeout')),12000);script.src=manifest.browseScriptSrc+'?v='+encodeURIComponent(manifest.revision)+'&attempt='+attempt;
        (document.head||document.body).append(script);
      });
    }
    async function http(){
      if(typeof fetch!=='function')throw Error('Fetch unavailable');
      const controller=typeof AbortController==='function'?new AbortController():null;let timer;
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(Error('Browse timeout'));},12000);});
      try{return await Promise.race([(async()=>{const response=await fetch(manifest.browseDataSrc+'?v='+encodeURIComponent(manifest.revision),{credentials:'same-origin',cache:attempt>1?'reload':'force-cache',...(controller?{signal:controller.signal}:{})});if(!response.ok)throw Error('Browse unavailable');return response.json();})(),timeout]);}finally{clearTimeout(timer);}
    }
    function load(){
      if(ready)return Promise.resolve();if(promise)return promise;
      observer?.disconnect();attempt++;state('loading');
      const protocol=window.location?.protocol;
      promise=(protocol==='file:'?carrier():['http:','https:'].includes(protocol)?http():Promise.reject(Error('Unsupported browse protocol')))
        .then(value=>{
          const products=validate(value);payload.textContent=JSON.stringify({...manifest,products});
          state('ready');initCatalogue(root);ready=true;
          const trigger=pendingTrigger;pendingTrigger=null;if(trigger?.isConnected!==false)trigger?.click?.();
        }).catch(()=>{promise=null;if(window.FitaparBrowseData)delete window.FitaparBrowseData[manifest.revision];state('error');});
      return promise;
    }
    retry?.addEventListener('click',event=>{if(ready)return;event.preventDefault();load();});
    document.addEventListener('click',event=>{
      if(ready)return;
      if(event.button>0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const trigger=event.target?.closest?.('[data-catalog-open]');
      if(trigger){event.preventDefault();pendingTrigger=trigger;load();}
      else if(event.target?.closest?.('a')?.getAttribute('href')==='#contact')pendingTrigger=null;
    },true);
    const linked=/^#(?:model-|clothing-details-)/.test(window.location?.hash||'')||new URLSearchParams(window.location?.search||'').has('model');
    if(linked)load();
    else if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))load();},{rootMargin:'400px'});observer.observe(root);}
    else load();
  }

  function initFabricPalette(root){
    const dialog=root.querySelector('[data-fabric-dialog]'),payload=root.querySelector('[data-fabric-data]');
    if(!dialog||typeof dialog.showModal!=='function'||!payload)return;
    let samples;try{samples=JSON.parse(payload.textContent);}catch{return;}
    if(!Array.isArray(samples))return;
    const title=root.querySelector('[data-fabric-title]'),image=root.querySelector('[data-fabric-image]'),full=root.querySelector('[data-fabric-full]'),note=root.querySelector('[data-fabric-note]'),models=root.querySelector('[data-fabric-models]');
    if(!title||!image||!full||!note||!models)return;
    function open(id){
      const sample=samples.find(item=>item.id===(id==='smoke'?'grey':id));
      if(!sample||!documentarySource(sample.image))return;
      title.textContent=sample.name;image.src=sample.image;image.alt=sample.alt||sample.name;image.width=sample.width;image.height=sample.height;full.href=sample.image;note.textContent=sample.note||'';
      models.replaceChildren();
      for(const model of sample.models||[]){
        if(!/^[a-z0-9-]+$/.test(model.id)||!/^[a-z0-9-]+$/.test(model.variant))continue;
        const link=document.createElement('a');link.className='topic-link';link.href='#model-'+model.id;
        link.dataset.catalogOpen=model.id;link.dataset.catalogVariant=model.variant;link.textContent=`${model.title} · ${model.colour} ↗`;models.append(link);
      }
      if(!models.children.length){const text=document.createElement('p');text.textContent='Обсудим этот оттенок для вашей модели.';models.append(text);}
      if(!dialog.open)dialog.showModal();
    }
    root.addEventListener('click',event=>{
      const trigger=event.target?.closest?.('[data-fabric-open]');
      if(trigger&&root.contains(trigger)){event.preventDefault();open(trigger.dataset.fabricOpen);return;}
      if(event.target?.closest?.('[data-fabric-close]'))dialog.close();
      if(event.target?.closest?.('[data-catalog-open]')&&dialog.contains(event.target))dialog.close();
      if(event.target===dialog)dialog.close();
    });
    const fromHash=()=>{let id;try{id=decodeURIComponent(window.location?.hash||'').match(/^#fabric-([a-z0-9-]+)$/)?.[1];}catch{return;}if(id)open(id);};
    window.addEventListener?.('hashchange',fromHash);fromHash();
  }

  document.querySelectorAll('[data-clothing-catalogue]').forEach(startCatalogue);
  document.querySelectorAll('[data-fabric-palette]').forEach(initFabricPalette);
}());

if (typeof document.addEventListener === 'function') document.addEventListener('click', event => {
  const trigger = event.target?.closest('[data-request-topic]');
  if (!trigger || trigger.dataset.requestTopic !== 'clothing-concept') return;
  const task = document.querySelector('#brief-task');
  if (!task) return;
  const outfit = trigger.dataset.outfitRequest;
  const line = outfit ? `Хочу обсудить для моей бани пример сочетания «${outfit}»: модели, палитру и оформление.` : 'Хочу обсудить концепцию банной одежды: модели для гостей и команды, палитру и состав партии.';
  const candidate = task.value + (task.value ? '\n\n' : '') + line;
  const alreadyIncluded = task.value.includes(line);
  if (!alreadyIncluded && candidate.length > (task.maxLength > 0 ? task.maxLength : 2000)) {
    event.preventDefault();
    const message = 'В обращении уже много текста. Сократите его, затем добавьте выбранный образ. Ваш текст сохранён.';
    const status = trigger.closest('[data-outfit-panel]')?.querySelector('[data-outfit-request-status]');
    if (status) status.textContent = message;
    const formStatus = document.querySelector('[data-form-status]');
    if (formStatus) formStatus.textContent = message;
    return;
  }
  const topic = document.querySelector('#brief-topic');
  const topicValue = [...(topic?.options || [])].some(option => option.value === 'Одежда под концепцию пространства') ? 'Одежда под концепцию пространства' : 'Банная одежда';
  if (topic?.options && [...topic.options].some(option => option.value === topicValue)) {
    topic.value = topicValue; topic.dispatchEvent(new Event('input',{bubbles:true}));
  }
  if (alreadyIncluded) return;
  task.value = candidate; task.dispatchEvent(new Event('input',{bubbles:true}));
});

document.querySelectorAll('[data-outfit-viewer]').forEach(viewer => {
  const tabs = [...viewer.querySelectorAll('[data-outfit-select]')];
  const panels = [...viewer.querySelectorAll('[data-outfit-panel]')];
  if (!tabs.length || tabs.length !== panels.length) return;
  const tabList = viewer.querySelector('[data-outfit-tabs]');
  tabList.setAttribute('role','tablist');
  panels.forEach(panel => {
    const status = document.createElement('p'); status.className = 'concept-look-request-status';
    status.setAttribute('data-outfit-request-status',''); status.setAttribute('role','status');
    panel.querySelector('.concept-look-copy')?.append(status);
  });
  function choose(index, focus = false) {
    tabs.forEach((tab,i) => {
      const selected = i === index;
      tab.setAttribute('role','tab'); tab.setAttribute('aria-selected',String(selected));
      tab.setAttribute('aria-controls',panels[i].id); tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected; panels[i].setAttribute('role','tabpanel');
      panels[i].setAttribute('aria-labelledby',tab.id);
    });
    if (focus) tabs[index].focus({preventScroll:true});
  }
  tabs.forEach((tab,index) => {
    tab.addEventListener('click',event => { event.preventDefault(); choose(index); });
    tab.addEventListener('keydown',event => {
      let next;
      if (event.key === 'ArrowRight') next = (index+1)%tabs.length;
      else if (event.key === 'ArrowLeft') next = (index+tabs.length-1)%tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length-1;
      if (next === undefined) return;
      event.preventDefault(); choose(next,true);
    });
  });
  choose(0); viewer.dataset.enhanced = 'true';
});

// Full viewport material field; palette dialogs and collection filters stay independent.
document.querySelectorAll('[data-fabric-materials]').forEach(root=>{
 const tabs=[...root.querySelectorAll('[data-material-tab]')], panels=[...root.querySelectorAll('[data-material-panel]')];
 function choose(index,focus=false){tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1});panels.forEach((panel,i)=>panel.hidden=i!==index);if(focus)tabs[index].focus()}
 tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>choose(index));tab.addEventListener('keydown',event=>{let i;if(event.key==='ArrowRight')i=(index+1)%tabs.length;if(event.key==='ArrowLeft')i=(index+tabs.length-1)%tabs.length;if(event.key==='Home')i=0;if(event.key==='End')i=tabs.length-1;if(i!==undefined){event.preventDefault();choose(i,true)}})});
 const fit=()=>{root.style.width=document.documentElement.clientWidth+'px';root.style.marginLeft='0px';root.style.marginRight='0px';const left=root.getBoundingClientRect().left;root.style.marginLeft=-left+'px';root.style.marginRight=-left+'px';root.style.boxSizing='border-box'};
 const track=root.querySelector('.fabric-circle-track'),arrows=root.querySelector('[data-fabric-arrows]');
 if(track&&arrows){const prev=arrows.querySelector('[data-fabric-prev]'),next=arrows.querySelector('[data-fabric-next]');
 const update=()=>{const max=track.scrollWidth-track.clientWidth;arrows.hidden=max<2;prev.disabled=track.scrollLeft<2;next.disabled=track.scrollLeft>=max-2};
 const move=direction=>track.scrollBy({left:direction*Math.max(176,track.clientWidth*.7),behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));track.addEventListener('scroll',update,{passive:true});new ResizeObserver(update).observe(track);update();}
 choose(0);fit();window.addEventListener('resize',fit);
});

// Order galleries: actual photos, detail crops and clearly captioned mockups.
(()=>{let dialog,opener,photos=[],index=0;
 const show=()=>{const photo=photos[index];dialog.querySelector('img').src=photo.src;dialog.querySelector('img').alt=photo.alt||'';dialog.querySelector('figcaption').textContent=photo.alt||'';dialog.querySelector('[data-sample-count]').textContent=`${index+1} / ${photos.length}`;dialog.querySelectorAll('[data-sample-move]').forEach(b=>b.hidden=photos.length<2)};
 document.addEventListener('click',event=>{
 const link=event.target.closest?.('.catalogue-headwear-sample-image');if(!link)return;
 event.preventDefault();opener=link;photos=JSON.parse(link.dataset.sampleGallery||'[]');if(!photos.length)photos=[{src:link.href,alt:link.querySelector('img')?.alt}];index=0;
 if(!dialog){dialog=document.createElement('dialog');dialog.className='headwear-sample-dialog';dialog.setAttribute('aria-label','Изделия для заказчика');dialog.innerHTML='<button type="button" data-sample-close aria-label="Закрыть фотографии">×</button><figure><img alt=""><figcaption></figcaption></figure><nav class="sample-gallery-navigation" aria-label="Фотографии заказа"><button type="button" data-sample-move="-1" aria-label="Предыдущее фото">←</button><span data-sample-count aria-live="polite"></span><button type="button" data-sample-move="1" aria-label="Следующее фото">→</button></nav>';document.body.append(dialog);dialog.querySelector('[data-sample-close]').addEventListener('click',()=>dialog.close());dialog.querySelectorAll('[data-sample-move]').forEach(b=>b.addEventListener('click',()=>{index=(index+Number(b.dataset.sampleMove)+photos.length)%photos.length;show()}));dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();index=(index+(e.key==='ArrowRight'?1:-1)+photos.length)%photos.length;show()}});dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>opener?.focus());}
 show();dialog.showModal();
 });})();

document.addEventListener('click',event=>{const button=event.target.closest?.('[data-headwear-prev],[data-headwear-next]');if(!button)return;const track=button.closest('[data-catalog-samples]').querySelector('.catalogue-headwear-sample-grid');track.scrollBy({left:(button.hasAttribute('data-headwear-prev')?-1:1)*(track.clientWidth/2+12),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});});

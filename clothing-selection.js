/* Одна подборка для одежды и идей комплектации. В браузере хранятся ID, количество и указанный размер. */
(function () {
  'use strict';
  const MAX_ITEMS = 30;
  const clampQty = value => Number.isFinite(Number(value)) ? Math.min(999, Math.max(1, Math.round(Number(value)))) : 1;
  const normaliseSize = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 24) : '';
  const keyOf = item => [item.type, item.id, item.variantId || '', item.size || ''].join('/');

  function metadata(item, payload) {
    if (!item || !payload) return null;
    if (item.type === 'equipment') {
      const equipment = payload.equipment?.find(entry => entry.id === item.id);
      return equipment ? {title:equipment.label, note:'Состав и стоимость уточним.'} : null;
    }
    if (item.type === 'fan') {
      const fan = payload.fans?.find(entry => entry.id === item.id);
      const variant = fan?.variants?.find(entry => entry.id === item.variantId);
      return variant ? {title:fan.title,color:variant.color,note:'Размер, материал и стоимость согласуем.'} : null;
    }
    if (item.type !== 'clothing') return null;
    const product = payload.products?.find(entry => entry.id === item.id && !entry.archived);
    const variant = product?.variants?.find(entry => entry.id === item.variantId);
    return variant ? {title:product.title, color:variant.color, note:product.madeToOrder ? 'Индивидуально под заказ.' : 'Наличие ткани и возможность пошива уточним.'} : null;
  }

  function migratedShirt(item, payload) {
    if (item.type !== 'clothing' || item.id !== 'wrap-jacket' || item.variantId !== 'olive' || metadata(item, payload)) return item;
    const replacement = {...item, id:'v-neck-bath-shirt'};
    return metadata(replacement, payload) ? replacement : item;
  }

  function legacyShirt(entry, payload) {
    if (!['Банная рубаха с карманом','Банная рубаха на запах'].includes(entry.model)) return null;
    const item = ['Оливковый','Камуфляж'].includes(entry.color)
      ? {type:'clothing',id:'v-neck-bath-shirt',variantId:'olive',qty:entry.qty}
      : entry.color === 'Красный' ? {type:'clothing',id:'wrap-jacket',variantId:'red',qty:entry.qty} : null;
    return item && metadata(item, payload) ? item : null;
  }

  function normaliseSelection(raw, payload, legacy = false) {
    if (!Array.isArray(raw)) return [];
    const result = [];
    for (const entry of raw.slice(0, 200)) {
      if (!entry || typeof entry !== 'object') continue;
      let item = entry;
      if (legacy) {
        const products = payload.products?.filter(product => !product.archived && product.title === entry.model && product.variants.some(variant => variant.color === entry.color)) || [];
        if (products.length === 0) item = legacyShirt(entry, payload);
        else {
          if (products.length !== 1) continue;
          const variants = products[0].variants.filter(variant => variant.color === entry.color);
          if (variants.length !== 1) continue;
          item = {type:'clothing', id:products[0].id, variantId:variants[0].id, qty:entry.qty};
        }
      }
      if (!item) continue;
      item = migratedShirt(item, payload);
      if (!metadata(item, payload)) continue;
      const clean = ['clothing','fan'].includes(item.type) ? {type:item.type,id:item.id,variantId:item.variantId,qty:clampQty(item.qty)} : {type:'equipment',id:item.id,qty:clampQty(item.qty)};
      const size = item.type === 'clothing' ? normaliseSize(item.size) : '';
      if (size) clean.size = size;
      const existing = result.find(value => keyOf(value) === keyOf(clean));
      if (existing) existing.qty = clampQty(existing.qty + clean.qty);
      else if (result.length < MAX_ITEMS) result.push(clean);
    }
    return result;
  }

  function selectionLines(items, payload) {
    return normaliseSelection(items, payload).map(item => {
      const entry = metadata(item, payload);
      return ['clothing','fan'].includes(item.type) ? `– ${entry.title}, цвет «${entry.color}»${item.size ? ", размер " + item.size : ""} – ${item.qty} шт.${item.type==='fan'?' Размер, материал и стоимость согласуем.':''}` : `– ${entry.title} – ${item.qty} шт.; состав и стоимость уточним.`;
    });
  }

  function selectionBlock(lines) {
    return '\n\nПодборка для расчёта (не заказ):\n' + lines.join('\n') + '\n\nПрошу уточнить состав, размеры, стоимость и сроки.';
  }

  function prepareSelectionText(previous, lines, lastSuffix = '') {
    const base = lastSuffix && previous.endsWith(lastSuffix) ? previous.slice(0, -lastSuffix.length) : previous;
    return base + selectionBlock(lines);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {normaliseSelection, selectionLines, prepareSelectionText};
    return;
  }
  const panel = document.querySelector('[data-order-selection]');
  const payloadNode = document.querySelector('[data-selection-catalog]');
  if (!panel || !payloadNode) return;
  let descriptor;
  try { descriptor = JSON.parse(payloadNode.textContent); } catch { return; }
  const validPayload = value => value && Array.isArray(value.products) && Array.isArray(value.equipment);
  let payload = validPayload(descriptor) ? descriptor : null;
  const dataUrl = descriptor?.url;
  if (!payload && (typeof dataUrl !== 'string' || !/^assets\/catalogue-data\/[a-z0-9-]+\.json$/.test(dataUrl))) return;
  let loading = null;

  const STORAGE_KEY = 'fitapar-selection-v2';
  const LEGACY_KEY = 'fitapar-selection-v1';
  const list = panel.querySelector('[data-selection-list]');
  const panelStatus = panel.querySelector('[data-selection-panel-status]');
  const counter = document.querySelector('[data-selection-open]');
  const summary = panel.querySelector('summary');
  const dialog = document.querySelector('[data-catalog-dialog]');
  let items = [];
  let lastTransfer = '';
  let opener = null;
  let announcedCount = -1;
  let savedRaw = [], savedLegacy = false;
  let restoring = false;
  const track = (name, props) => { if (typeof window.fitaparTrack === 'function') window.fitaparTrack(name, props); };
  const save = () => { try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({version:2,items})); } catch { /* Selection remains available until reload. */ } };
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const value = JSON.parse(saved);
      savedRaw = value?.version === 2 && Array.isArray(value.items) ? value.items : [];
    } else { savedRaw = JSON.parse(window.localStorage.getItem(LEGACY_KEY) || '[]'); savedLegacy = true; }
  } catch { savedRaw = []; }
  if (!Array.isArray(savedRaw)) savedRaw=[];
  savedRaw=savedRaw.filter(value=>value && typeof value==='object').slice(0,MAX_ITEMS);
  restoring=savedRaw.length>0;

  function restore() {
    items=normaliseSelection(savedRaw,payload,savedLegacy);savedRaw=[];restoring=false;save();
    try { window.localStorage.removeItem(LEGACY_KEY); } catch { /* Private mode. */ }
  }
  function ensureMetadata() {
    if(payload)return Promise.resolve(payload);
    if(loading)return loading;
    panelStatus.textContent='Загружаем подборку…';
    loading=fetch(dataUrl,{credentials:'same-origin'}).then(response=>{
      if(!response.ok)throw new Error('Selection data unavailable');return response.json();
    }).then(value=>{
      if(!validPayload(value))throw new Error('Invalid selection data');
      payload=value;restore();render();panelStatus.textContent='';return payload;
    }).catch(()=>{
      panelStatus.textContent='Не удалось загрузить подборку. Попробуйте добавить изделие ещё раз.';
      return null;
    }).finally(()=>{loading=null;});
    return loading;
  }
  if(payload)restore();

  function syncEquipmentButtons() {
    document.querySelectorAll('[data-equipment-selection],[data-equip-add]').forEach(button => {
      const id = button.dataset.equipmentSelection || button.dataset.equipAdd;
      const qty = items.find(item => item.type === 'equipment' && item.id === id)?.qty || 0;
      const entry = payload?.equipment?.find(item => item.id === id);
      button.textContent = qty ? 'Добавлено · ' + qty : '+ В подборку';
      button.setAttribute('aria-pressed', String(qty > 0));
      button.setAttribute('aria-label', (qty ? 'Открыть подборку: ' : 'Добавить в подборку: ') + (entry?.label || 'предмет') + (qty ? ', ' + qty + ' шт.' : ''));
      button.title = qty ? 'Изменить количество или убрать из подборки' : 'Добавить в подборку для расчёта';
    });
  }

  function updateCounts() {
    syncEquipmentButtons();
    const count = restoring ? savedRaw.length : items.length;
    document.querySelectorAll('[data-selection-count]').forEach(node => { node.textContent = String(count); });
    if (counter) {
      counter.hidden = count === 0;
      counter.setAttribute('aria-label', `Открыть подборку для расчёта: позиций ${count}`);
      counter.setAttribute('aria-expanded', String(panel.open));
    }
    panel.hidden = count === 0 && !panel.open;
    panel.querySelector('[data-selection-empty]').hidden = count > 0;
    panel.querySelector('[data-selection-transfer]').disabled = count === 0 || restoring;
    panel.querySelector('[data-selection-clear]').disabled = count === 0;
    if (announcedCount !== count) {
      announcedCount = count;
      document.dispatchEvent(new CustomEvent('fitapar:selection-change',{detail:{count}}));
    }
  }

  function render() {
    list.replaceChildren(...items.map((item, index) => {
      const entry = metadata(item, payload);
      const row = document.createElement('li');
      const copy = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = entry.title;
      const sizeLabel = item.size ? 'размер ' + item.size : '';
      const itemLabel = [entry.title, entry.color, sizeLabel].filter(Boolean).join(', ');
      const note = document.createElement('span');
      note.textContent = [entry.color ? 'Цвет: ' + entry.color + '.' : '', item.size ? 'Размер: ' + item.size + '.' : '', entry.note].filter(Boolean).join(' ');
      copy.append(name, note);
      const qtyLabel = document.createElement('label'); qtyLabel.className = 'selection-quantity';
      const label = document.createElement('span'); label.textContent = 'Количество';
      const qty = document.createElement('input');
      Object.assign(qty, {type:'number',min:'1',max:'999',step:'1',value:String(item.qty),inputMode:'numeric'});
      qty.setAttribute('aria-label', 'Количество: ' + itemLabel);
      qty.addEventListener('change', () => {
        const current = items.find(value => keyOf(value) === keyOf(item));
        if (!current) return;
        current.qty = clampQty(qty.value); qty.value = String(current.qty); save(); updateCounts();
      });
      qtyLabel.append(label, qty);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Убрать';
      remove.setAttribute('aria-label', 'Убрать из подборки: ' + itemLabel);
      remove.addEventListener('click', () => {
        items = items.filter(value => keyOf(value) !== keyOf(item)); save(); render();
        (list.children[Math.min(index, items.length - 1)]?.querySelector('button') || summary)?.focus({preventScroll:true});
        panelStatus.textContent = 'Позиция убрана из подборки.';
      });
      row.append(copy, qtyLabel, remove);
      return row;
    }));
    updateCounts();
  }

  function add(choice) {
    if(!payload)return ensureMetadata().then(value=>value?add(choice):false);
    const incoming = normaliseSelection([choice], payload);
    if (!incoming.length) return false;
    if (items.length >= MAX_ITEMS && !items.some(item => keyOf(item) === keyOf(incoming[0]))) {
      panelStatus.textContent = 'В подборке уже 30 позиций. Перенесите её в обращение.';
      return false;
    }
    const previousCount = items.length;
    items = normaliseSelection([...items, incoming[0]], payload); save(); render();
    if (previousCount === items.length) document.dispatchEvent(new CustomEvent('fitapar:selection-change',{detail:{count:items.length}}));
    panelStatus.textContent = 'Добавлено в подборку. Количество можно изменить перед обращением.';
    track('selection_add', {type:incoming[0].type,id:incoming[0].id,qty:incoming[0].qty});
    return true;
  }

  function openPanel(trigger) {
    if(restoring){ensureMetadata().then(value=>{if(value)openPanel(trigger);});return;}
    if (!items.length) return;
    opener = trigger || document.activeElement;
    panel.hidden = false; panel.open = true; updateCounts();
    panel.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',block:'center'});
    summary?.focus({preventScroll:true});
  }
  counter?.addEventListener('click', event => { event.preventDefault(); openPanel(counter); });
  panel.addEventListener('toggle', updateCounts);
  function closePanel() {
    panel.open = false; updateCounts();
    if (items.length) (opener?.isConnected ? opener : summary)?.focus({preventScroll:true});
    else document.querySelector('#brief-task')?.focus();
  }
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !panel.open) return;
    event.preventDefault(); closePanel();
  });
  panel.querySelector('[data-selection-close]')?.addEventListener('click', closePanel);
  document.addEventListener('fitapar:selection-add', event => add(event.detail));
  document.addEventListener('click', async event => {
    const button=event.target.closest?.('[data-equipment-selection],[data-equip-add]');
    if(!button)return;
    const id=button.dataset.equipmentSelection || button.dataset.equipAdd;
    if(restoring && !await ensureMetadata()) return;
    if(items.some(item=>item.type==='equipment' && item.id===id)){openPanel(button);return;}
    button.disabled=true;
    try{await add({type:'equipment',id,qty:1});}
    finally{button.disabled=false;syncEquipmentButtons();}
  });
  document.addEventListener('fitapar:selection-controls-ready',syncEquipmentButtons);
  const readClothingParameters = node => ({
    qty: clampQty(node.querySelector('[data-selection-qty]')?.value),
    size: normaliseSize(node.querySelector('[data-selection-size]')?.value)
  });
  window.FitaparSelection = Object.freeze({add, open:() => openPanel(), count:() => restoring?savedRaw.length:items.length, ready:ensureMetadata, readClothingParameters});

  dialog?.querySelector('[data-selection-add-button]')?.addEventListener('click', async () => {
    const status = dialog.querySelector('[data-selection-status]');
    const choice = {type:'clothing',id:dialog.dataset.selectionProduct,variantId:dialog.dataset.selectionVariant,...readClothingParameters(dialog)};
    const result=add(choice);
    if (!(typeof result==='boolean'?result:await result)) { if (status) status.textContent = 'Не удалось добавить модель. Проверьте цвет и состав подборки.'; return; }
    if (status) status.textContent = 'Добавлено. Подборка доступна по кнопке внизу страницы.';
  });
  dialog?.addEventListener('close', () => {
    const qty = dialog.querySelector('[data-selection-qty]'); if (qty) qty.value = '1';
    const size = dialog.querySelector('[data-selection-size]'); if (size) size.value = '';
    const status = dialog.querySelector('[data-selection-status]'); if (status) status.textContent = '';
  });

  panel.querySelector('[data-selection-transfer]')?.addEventListener('click', () => {
    const task = document.querySelector('#brief-task');
    if (!task || !items.length) return;
    const lines = selectionLines(items, payload);
    const candidate = prepareSelectionText(task.value, lines, lastTransfer);
    if (candidate.length > (task.maxLength > 0 ? task.maxLength : 2000)) {
      panelStatus.textContent = 'Подборка не поместилась в обращение. Сократите текст или число позиций и перенесите её ещё раз. Ваш текст сохранён.';
      return;
    }
    task.value = candidate;
    lastTransfer = selectionBlock(lines);
    const topic = document.querySelector('#brief-topic');
    const label = items.every(item => ['clothing','fan'].includes(item.type)) ? 'Банная одежда' : 'Комплектация бани';
    if (topic?.options && [...topic.options].some(option => option.value === label)) {
      topic.value = label; topic.dispatchEvent(new Event('input', {bubbles:true}));
    }
    task.dispatchEvent(new Event('input', {bubbles:true}));
    panelStatus.textContent = 'Подборка перенесена в обращение. Проверьте текст перед отправкой.';
    track('selection_transfer', {positions:items.length});
    document.querySelector('#contact')?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',block:'start'});
    task.focus({preventScroll:true});
  });
  panel.querySelector('[data-selection-clear]')?.addEventListener('click', () => { items = [];savedRaw=[];restoring=false;save();render();summary?.focus({preventScroll:true});panelStatus.textContent='Подборка очищена.'; });
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY) return;
    try {
      const saved=JSON.parse(event.newValue||'{}'),raw=saved.version===2&&Array.isArray(saved.items)?saved.items:[];
      if(payload){items=normaliseSelection(raw,payload);render();}
      else{savedRaw=raw.slice(0,MAX_ITEMS);savedLegacy=false;restoring=savedRaw.length>0;updateCounts();if(restoring)ensureMetadata();}
    } catch { /* Keep the current selection on invalid external data. */ }
  });
  render();
  if(restoring)ensureMetadata();
}());

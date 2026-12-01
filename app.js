/* Аналитика ФИТАpar (20.11.2026): только названия событий и выбранные параметры – без текста обращения,
   имён, телефонов и других персональных данных. Внешний счётчик не подключён: события уходят в
   window.dataLayer (если владелец его подключит) и как CustomEvent 'fitapar:track'. Переход в Telegram ≠ отправленная заявка. */
(() => {
  'use strict';
  const allowed = new Set(['label', 'topic', 'model', 'color', 'qty', 'positions', 'place', 'kind']);
  window.fitaparTrack = (name, props = {}) => {
    const safe = {};
    for (const [key, value] of Object.entries(props)) if (allowed.has(key) && ['string', 'number'].includes(typeof value)) safe[key] = String(value).slice(0, 80);
    const payload = { event: 'fitapar_' + name, page: String(window.location?.pathname || '').split('/').pop() || 'index.html', ...safe };
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    if (typeof CustomEvent === 'function' && typeof document.dispatchEvent === 'function') document.dispatchEvent(new CustomEvent('fitapar:track', { detail: payload }));
  };
  const track = window.fitaparTrack;
  if (typeof document.addEventListener !== 'function') return;
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a,button');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (link.dataset.track) track(link.dataset.track, { label: link.dataset.trackLabel || link.textContent.trim() });
    else if (/^https:\/\/t\.me\//.test(href)) track('telegram_open', { place: link.closest('[id]')?.id || 'page' });
    else if (href.startsWith('tel:')) track('phone_click', { place: link.closest('[id]')?.id || 'page' });
    else if (/wildberries\.ru|ozon\.ru/.test(href)) track('marketplace_open', { label: link.closest('[data-catalog-card]')?.dataset.catalogCard || 'dialog' });
    else if (link.matches('[data-card-variant],[data-dialog-variant]')) track('variant_select', { color: link.textContent.trim() });
    else if (link.matches('[data-copy-brief],[data-quote-copy]')) track('message_copy');
    else if (link.closest('#clothing-b2b') && href === '#order-calculator') track('batch_quote_start');
  });
})();

(() => {
  'use strict';
  const menuButton = document.querySelector('[data-menu-toggle]');
  const navigation = document.querySelector('[data-navigation]');
  if (menuButton && navigation) {
    navigation.dataset.enhanced = 'true';
    const closeMenu = () => {
      navigation.dataset.open = 'false';
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.textContent = 'Меню';
    };
    menuButton.addEventListener('click', () => {
      const open = navigation.dataset.open !== 'true';
      navigation.dataset.open = String(open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.textContent = open ? 'Закрыть' : 'Меню';
    });
    const group = navigation.querySelector('.nav-group');
    navigation.addEventListener('click', event => {
      if (!event.target.closest('a')) return;
      if (group?.open) group.open = false;
      closeMenu();
    });
    document.addEventListener('click', event => {
      if (group?.open && !group.contains(event.target)) group.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && group?.open && group.contains(document.activeElement)) {
        group.open = false;
        group.querySelector('summary').focus();
        return;
      }
      if (event.key === 'Escape' && navigation.dataset.open === 'true') {
        closeMenu();
        menuButton.focus();
      }
    });
  }

  const scenarioTabs = [...document.querySelectorAll('[data-scenario-tab]')];
  const scenarioPanels = [...document.querySelectorAll('[data-scenario-panel]')];
  const tabList = document.querySelector('[data-scenario-tabs]');
  const activateScenario = selected => {
    scenarioTabs.forEach(tab => {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    scenarioPanels.forEach(panel => {
      panel.hidden = panel.id !== selected.getAttribute('aria-controls');
    });
  };
  if (scenarioTabs.length && tabList) {
    tabList.hidden = false;
    activateScenario(scenarioTabs[0]);
    scenarioTabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateScenario(tab));
      tab.addEventListener('keydown', event => {
        let nextIndex;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % scenarioTabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + scenarioTabs.length) % scenarioTabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = scenarioTabs.length - 1;
        if (nextIndex === undefined) return;
        event.preventDefault();
        activateScenario(scenarioTabs[nextIndex]);
        scenarioTabs[nextIndex].focus();
      });
    });
  }

  const awardButtons = [...document.querySelectorAll('[data-award-open]')];
  const awardTrack = document.querySelector('[data-award-track]');
  document.querySelectorAll('[data-award-scroll]').forEach(button => {
    button.addEventListener('click', () => {
      if (!awardTrack) return;
      const distance = Math.max(280, awardTrack.clientWidth * 0.85) * Number(button.dataset.awardScroll);
      awardTrack.scrollBy({left:distance,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
  });
  const awardDialog = document.querySelector('[data-award-dialog]');
  if (awardDialog && awardButtons.length) {
    const awardImage = awardDialog.querySelector('[data-award-image]');
    const awardTitle = awardDialog.querySelector('#award-dialog-title');
    const awardCaption = awardDialog.querySelector('[data-award-caption]');
    const awardPosition = awardDialog.querySelector('[data-award-position]');
    let activeAward = 0;
    let awardTrigger;
    let originalOverflow = '';
    const showAward = index => {
      activeAward = (index + awardButtons.length) % awardButtons.length;
      const button = awardButtons[activeAward];
      awardImage.src = button.dataset.awardSrc;
      awardImage.alt = button.dataset.awardTitle;
      awardTitle.textContent = button.dataset.awardTitle;
      awardCaption.textContent = button.dataset.awardDescription;
      awardPosition.textContent = `${activeAward + 1} / ${awardButtons.length}`;
    };
    awardButtons.forEach((button,index) => button.addEventListener('click', () => {
      if (typeof awardDialog.showModal !== 'function') {
        window.location.href = button.dataset.awardSrc;
        return;
      }
      awardTrigger = button;
      showAward(index);
      originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      awardDialog.showModal();
    }));
    awardDialog.querySelector('[data-award-close]').addEventListener('click', () => awardDialog.close());
    awardDialog.querySelector('[data-award-previous]').addEventListener('click', () => showAward(activeAward - 1));
    awardDialog.querySelector('[data-award-next]').addEventListener('click', () => showAward(activeAward + 1));
    awardDialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showAward(activeAward + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    awardDialog.addEventListener('click', event => {
      if (event.target === awardDialog) awardDialog.close();
    });
    awardDialog.addEventListener('close', () => {
      document.body.style.overflow = originalOverflow;
      if (awardTrigger) awardTrigger.focus();
    });
  }

  const form = document.querySelector('[data-brief-form]');
  if (!form) return;
  const topic = document.querySelector('#brief-topic');
  const city = document.querySelector('#brief-city');
  const site = document.querySelector('#brief-site');
  const task = document.querySelector('#brief-task');
  const output = document.querySelector('[data-brief-output]');
  const message = document.querySelector('#brief-message');
  const status = document.querySelector('[data-form-status]');
  const copyButton = document.querySelector('[data-copy-brief]');
  const queryTopic = new URLSearchParams(window.location.search).get('topic');
  const ownerTopics = {guest:'Ваша баня глазами клиента', booking:'Разбор записи гостей'};
  const requestedTopic = Object.hasOwn(ownerTopics, queryTopic) ? ownerTopics[queryTopic] : queryTopic;
  if ([...topic.options].some(option => option.value === requestedTopic)) topic.value = requestedTopic;
  // Короткая подсказка под конкретную задачу вместо одного длинного опроса.
  const hints = {
    'Бесплатная экспресс-диагностика': 'Что сейчас хотите изменить в работе бани? Например, гостям бывает трудно выбрать программу.',
    'Ваша баня глазами клиента': 'Как гость находит вашу баню и какой шаг вы хотите проверить?',
    'Разбор записи гостей': 'Из какого канала приходят обращения и в какой момент их приходится уточнять?',
    'Концепция и строительство': 'Где участок или помещение, для кого баня, на каком вы этапе, есть ли планы и ориентир бюджета.',
    'Строительная или отделочная компания': 'Чем занимается компания, какой объект или процесс обсуждаем: решения для заказчика, совместная работа или автоматизация.',
    'Комплектация бани': 'Какие зоны нужно оснастить, что уже есть, какие предметы требуются, размеры и пожелания',
    'Банная одежда': 'Модель и цвет, количество, размеры или нужна помощь, город и желаемые сроки.',
    'Одежда под концепцию пространства': 'Характер пространства, кто будет носить одежду (гости, мастера, администраторы), примерное количество и сроки.',
    'Развитие банного бизнеса': 'Что хотите изменить и какие данные уже есть: обращения, записи, загрузка, выручка, расходы.',
    'ИИ-помощники': 'Какой процесс хотите упростить, сколько времени он занимает сейчас и где хранятся данные.'
  };
  const defaultHint = task.placeholder;
  const applyHint = () => { task.placeholder = task.dataset?.hintTopic === topic.value ? defaultHint : hints[topic.value] || defaultHint; };
  topic.addEventListener('change', applyHint);
  topic.addEventListener('input', applyHint);
  applyHint();
  const addContext = ({topic: selectedTopic, text, replaceText} = {}) => {
    if (typeof text !== 'string' || !text.trim()) return false;
    const block = text.trim();
    const previous = replaceText ? task.value.split(replaceText).join('').trim() : (task.value.trim() ? task.value : '');
    const value = previous.split(/\n\s*\n/).includes(block) ? previous : [previous, block].filter(Boolean).join('\n\n');
    if (task.maxLength > 0 && value.length > task.maxLength) {
      status.textContent = 'В поле уже много текста. Сократите его или добавьте выбранное решение своими словами.';
      return false;
    }
    if ([...topic.options].some(option => option.value === selectedTopic)) topic.value = selectedTopic;
    task.value = value;
    topic.dispatchEvent(new Event('change', {bubbles:true}));
    task.dispatchEvent(new Event('input', {bubbles:true}));
    status.textContent = 'Выбранное решение добавлено в описание задачи. Дополните его и подготовьте сообщение.';
    return true;
  };
  window.FitaparBrief = {addContext};
  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-request-context]');
    if (!control) return;
    event.preventDefault();
    if (!addContext({topic:control.dataset.contextTopic,text:control.dataset.requestContext})) {
      const localStatus = control.closest('.media-copy')?.querySelector('[data-media-request-status]');
      if (localStatus) localStatus.textContent = status.textContent;
      control.focus();
      return;
    }
    document.querySelector('[data-media-viewer][open]')?.close('brief');
    document.querySelector('#contact')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    task.focus({preventScroll:true});
  });
  let started = false;
  form.addEventListener('focusin', () => { if (!started) { started = true; window.fitaparTrack?.('inquiry_start', { topic: topic.value }); } });
  const invalidateBrief = () => {
    output.hidden = true;
    status.textContent = '';
  };
  [topic, city, task, site].filter(Boolean).forEach(field => field.addEventListener('input', invalidateBrief));
  task.addEventListener('input', () => task.setCustomValidity(''));
  const buildBrief = event => {
    event.preventDefault();
    const taskText = task.value.trim();
    const minimumLength = Math.max(1, task.minLength);
    task.setCustomValidity(taskText.length < minimumLength ? `Опишите задачу чуть подробнее: хотя бы ${minimumLength} символов.` : '');
    if (!form.reportValidity()) return;
    const lines = ['Здравствуйте, Надежда!', '', `Хочу обсудить: ${topic.value}.`];
    if (city.value.trim()) lines.push(`Город: ${city.value.trim()}.`);
    if (site?.value.trim()) lines.push(`Ссылка на баню: ${site.value.trim()}`);
    lines.push('', taskText, '', 'Подскажите, с какого шага можно начать.');
    message.value = lines.join('\n');
    output.hidden = false;
    status.textContent = 'Текст готов, но ещё не отправлен. Скопируйте его, откройте Telegram и отправьте Надежде – или позвоните.';
    window.fitaparTrack?.('message_prepared', { topic: topic.value });
    output.scrollIntoView({block:'nearest', behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  };
  form.addEventListener('submit', buildBrief);
  copyButton.addEventListener('click', async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(message.value);
      } else {
        message.focus();
        message.select();
        if (!document.execCommand('copy')) throw new Error('Copy unavailable');
      }
      status.textContent = 'Текст скопирован. Откройте Telegram и вставьте его в сообщение.';
    } catch {
      message.focus();
      message.select();
      status.textContent = 'Выделили текст. Скопируйте его вручную и вставьте в Telegram.';
    }
  });
})();

/* Local suggestions and product presets; no address data is sent anywhere. */
(() => {
 const inputs=[...document.querySelectorAll('input[name="city"],#brief-city')];
 if(inputs.length){
  const list=document.createElement('datalist');list.id='fitapar-city-choices';
  ['Кемерово','Кемеровская область — Кузбасс','Новосибирск','Новосибирская область','Новокузнецк','Томск','Томская область','Барнаул','Алтайский край','Красноярск','Красноярский край','Белово','Ленинск-Кузнецкий','Прокопьевск','Юрга','Москва','Санкт-Петербург'].forEach(city=>{const option=document.createElement('option');option.value=city;list.append(option);});
  document.body.append(list);
  inputs.forEach(input=>{input.setAttribute('list',list.id);input.addEventListener('input',()=>{if(input.value.length===1){const aliases={k:'К',n:'Н',t:'Т',b:'Б',a:'А',m:'М',y:'Ю',p:'П',l:'Л'};const replacement=aliases[input.value.toLowerCase()];if(replacement)input.value=replacement;}});});
 }
 const form=document.querySelector('[data-quote-calculator="construction"]');if(!form)return;
 const options={'round':{format:'Круглая баня-бочка',length:'2',width:'2.2'},'quadro':{format:'Баня-бочка квадро',length:'2',width:'2.1'},'module':{format:'Модульная баня или дом',length:'8',width:'5'}};
 function apply(key){
  const preset=options[key];if(!preset)return;
  for(const [name,value] of Object.entries(preset)){const field=form.elements.namedItem(name);if(field){field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));}}
  form.closest('details').open=true;
 }
 const sizeLists=[['bath-length-choices',['2','3','4','4.5','6','8','10']],['bath-width-choices',['2','2.1','2.2','2.4','3','4','5','6']]];
 sizeLists.forEach(([id,values])=>{const list=document.createElement('datalist');list.id=id;values.forEach(value=>{const option=document.createElement('option');option.value=value;list.append(option);});document.body.append(list);});
 const format=form.elements.namedItem('format');
 format?.addEventListener('change',()=>{const key=Object.keys(options).find(key=>options[key].format===format.value);if(key)apply(key);});
 document.addEventListener('click',event=>{const link=event.target.closest?.('[data-bath-preset]');if(!link)return;event.preventDefault();apply(link.dataset.bathPreset);form.scrollIntoView({block:'center',behavior:'auto'});form.elements.namedItem('length')?.focus({preventScroll:true});});
})();

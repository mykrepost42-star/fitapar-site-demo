// «Все заявки в одной ленте» – локальная демонстрация. Каналы не подключены, сеть не используется.
(function (global) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const safeId = value => text(value) && /^[a-zA-Z0-9_-]+$/.test(value);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

  function validLead(lead, stages, sources) {
    return record(lead) && safeId(lead.id) && stages.has(lead.stage) && Object.hasOwn(sources, lead.source) &&
      ['client', 'time', 'title', 'due', 'message', 'draft'].every(key => text(lead[key])) &&
      Number.isFinite(lead.sum) && lead.sum >= 0 &&
      Array.isArray(lead.fields) && lead.fields.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(text)) &&
      (!Object.hasOwn(lead, 'human') || text(lead.human)) &&
      (!Object.hasOwn(lead, 'clarify') || (Array.isArray(lead.clarify) && lead.clarify.every(text)));
  }

  function validateData(data) {
    if (!record(data) || !record(data.sources) || !Array.isArray(data.scenarios) || !data.scenarios.length) throw new Error('Demo data is invalid');
    const scenarioIds = new Set();
    for (const scenario of data.scenarios) {
      if (!record(scenario) || !safeId(scenario.id) || scenarioIds.has(scenario.id) ||
          !['label', 'hint', 'forText', 'channels'].every(key => text(scenario[key])) ||
          !record(scenario.kpi) || !Array.isArray(scenario.stages) || !scenario.stages.length ||
          !Array.isArray(scenario.leads) || !scenario.leads.length || !Array.isArray(scenario.incoming)) throw new Error('Demo scenario is invalid');
      scenarioIds.add(scenario.id);
      const stages = new Set();
      for (const stage of scenario.stages) {
        if (!record(stage) || !safeId(stage.id) || !text(stage.label) || stages.has(stage.id)) throw new Error('Demo stages are invalid');
        stages.add(stage.id);
      }
      const leadIds = new Set();
      for (const lead of [...scenario.leads, ...scenario.incoming]) {
        if (!validLead(lead, stages, data.sources) || leadIds.has(lead.id)) throw new Error('Demo lead is invalid');
        leadIds.add(lead.id);
      }
    }
  }

  function scenarioState(scenario) {
    return {leads: scenario.leads.map(lead => ({...lead, draftReady: false})), incomingUsed: 0};
  }

  function scenarioFromSearch(search) {
    if (typeof search !== 'string') return null;
    try {
      const entries = search.replace(/^\?/, '').split('&').map(part => part.split('='));
      const values = entries.filter(([key]) => decodeURIComponent(key) === 'scenario').map(([, value = '']) => decodeURIComponent(value));
      return values.length === 1 && ['builder', 'complex'].includes(values[0]) ? values[0] : null;
    } catch { return null; }
  }

  function analysis(lead) {
    return {
      facts: lead.fields.filter(([key]) => !/Не хватает|Вопрос|Действие|Риск/.test(key)),
      clarify: lead.clarify || lead.fields.filter(([key]) => /Не хватает|Вопрос/.test(key)).map(([, value]) => value),
      human: lead.human || 'Проверить актуальные условия, согласовать следующий шаг с клиентом и отправить ответ самостоятельно.'
    };
  }

  function createState(data, scenarioId) {
    const source = clone(data); validateData(source);
    const boards = Object.create(null);
    for (const scenario of source.scenarios) boards[scenario.id] = scenarioState(scenario);
    return {data: source, scenarioId: source.scenarios.some(item => item.id === scenarioId) ? scenarioId : source.scenarios[0].id,
      filter: 'all', stageFilter: 'all', guide: null, openId: null, freshId: null, boards,
      notice: 'Нажмите на любую заявку: откроется карточка с черновиком ответа.'};
  }

  function view(state) {
    const scenario = state.data.scenarios.find(item => item.id === state.scenarioId);
    const board = state.boards[scenario.id];
    const all = board.leads;
    const leads = all.filter(lead => state.filter === 'all' || lead.source === state.filter);
    const sumStages = new Set(scenario.kpi.sumStages || []);
    const kpis = {
      count: all.length,
      waiting: all.filter(lead => lead.stage === scenario.stages[0].id).length,
      sum: all.filter(lead => sumStages.has(lead.stage)).reduce((total, lead) => total + lead.sum, 0),
      channels: new Set(all.map(lead => lead.source)).size
    };
    const sources = [...new Set(all.map(lead => lead.source))];
    return {scenario, leads, all, kpis, sources, open: all.find(lead => lead.id === state.openId) || null,
      incomingLeft: scenario.incoming.length - board.incomingUsed, requestContext: scenario.request || 'Интересует своё рабочее окно для сценария «' + scenario.label + '».'};
  }

  function transition(state, action) {
    if (!record(action)) return state;
    const current = view(state);
    const next = clone(state);
    const board = next.boards[current.scenario.id];
    const lead = id => board.leads.find(item => item.id === id);
    switch (action.type) {
      case 'reset': { const fresh = createState(state.data, state.scenarioId); fresh.notice = 'Пример вернулся к началу.'; return fresh; }
      case 'scenario':
        if (!state.data.scenarios.some(item => item.id === action.id) || action.id === state.scenarioId) return state;
        Object.assign(next, {scenarioId: action.id, filter: 'all', stageFilter: 'all', openId: null, freshId: null,
          guide: state.guide ? {step: 0, leadId: null} : null,
          notice: 'Показан сценарий «' + state.data.scenarios.find(item => item.id === action.id).label + '».'});
        return next;
      case 'filter':
        if (action.id !== 'all' && !current.sources.includes(action.id)) return state;
        Object.assign(next, {filter: action.id, openId: null}); return next;
      case 'stage':
        if (action.id !== 'all' && !current.scenario.stages.some(stage => stage.id === action.id)) return state;
        next.stageFilter = action.id; next.openId = null; return next;
      case 'guide-start':
        Object.assign(next, {guide: {step: 0, leadId: null}, openId: null, filter: 'all', stageFilter: 'all'}); return next;
      case 'guide-skip':
        next.guide = null; next.notice = 'Можно работать с доской: открывайте заявки и меняйте этапы.'; return next;
      case 'guide-next': {
        if (!state.guide) return state;
        if (state.guide.step === 0) {
          let item;
          if (current.incomingLeft > 0) {
            item = {...clone(current.scenario.incoming[board.incomingUsed]), draftReady: false};
            board.incomingUsed += 1; board.leads.unshift(item);
          } else item = board.leads.find(item => item.stage === current.scenario.stages[0].id) || board.leads[0];
          Object.assign(next, {freshId: item.id, filter: 'all', stageFilter: item.stage});
          next.guide = {step: 1, leadId: item.id};
        } else if (state.guide.step === 1) next.guide.step = 2;
        else if (state.guide.step === 2) {
          const item = lead(state.guide.leadId); if (!item) return state;
          item.draftReady = true; item.checked = false; next.openId = item.id; next.guide.step = 3;
        } else return state;
        next.notice = 'Учебное обращение. Каналы не подключены, сообщение не отправляется.'; return next;
      }
      case 'open':
        if (!lead(action.id)) return state;
        next.openId = action.id; return next;
      case 'close': next.openId = null; return next;
      case 'draft': {
        const item = lead(state.openId); if (!item) return state;
        item.draftReady = true; next.notice = 'Черновик готов. Отправляет сотрудник после проверки.'; return next;
      }
      case 'check': {
        const item = lead(state.openId); if (!item || !item.draftReady) return state;
        item.checked = true;
        if (next.guide?.leadId === item.id) next.guide.step = 4;
        next.notice = 'Проверка отмечена в примере. Можно изменить этап; ответ остаётся черновиком.'; return next;
      }
      case 'advance': {
        const item = lead(state.openId); if (!item) return state;
        if (state.guide?.leadId === item.id && !item.checked) return state;
        const index = current.scenario.stages.findIndex(stage => stage.id === item.stage);
        if (index < 0 || index >= current.scenario.stages.length - 1) return state;
        item.stage = current.scenario.stages[index + 1].id;
        if (next.stageFilter !== 'all') next.stageFilter = item.stage;
        if (next.guide?.leadId === item.id) next.guide.step = 5;
        next.notice = item.client + ': этап «' + current.scenario.stages[index + 1].label + '».';
        next.openId = null; return next;
      }
      case 'incoming': {
        if (current.incomingLeft <= 0) return state;
        const item = {...clone(current.scenario.incoming[board.incomingUsed]), draftReady: false};
        board.incomingUsed += 1; board.leads.unshift(item);
        Object.assign(next, {freshId: item.id, filter: 'all', stageFilter: item.stage,
          notice: 'Новая заявка: ' + state.data.sources[item.source].label + ' · ' + item.client + '.'});
        return next;
      }
      default: return state;
    }
  }

  const money = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 0}).format(value) + ' ₽';

  function mount(root) {
    const doc = root.ownerDocument;
    const q = selector => root.querySelector(selector);
    let previousOverflow;
    const syncDrawerScroll = open => {
      const body = doc.body;
      if (!body) return;
      if (open && previousOverflow === undefined) {
        previousOverflow = body.style.overflow;
        body.style.overflow = 'hidden';
      } else if (!open && previousOverflow !== undefined) {
        // An initial render without a drawer must not release another dialog's lock.
        if (body.style.overflow === 'hidden') body.style.overflow = previousOverflow;
        previousOverflow = undefined;
      }
    };
    let state;
    try {
      const dataNode = q('[data-ai-demo-data]'); if (!dataNode) return;
      state = createState(JSON.parse(dataNode.textContent), scenarioFromSearch(doc.defaultView?.location?.search));
      if (doc.defaultView?.matchMedia?.('(max-width: 760px)').matches) state.stageFilter = view(state).scenario.stages[0].id;
      if (['[data-demo-for]', '[data-demo-channels]', '[data-demo-kpis]', '[data-demo-toolbar]', '[data-demo-board]',
        '[data-demo-notice]', '[data-demo-drawer]', '[data-demo-action="incoming"]'].some(selector => !q(selector))) return;
    } catch { return; }
    const el = (tag, className, content) => {
      const node = doc.createElement(tag); if (className) node.className = className;
      if (content !== undefined) node.textContent = content; return node;
    };
    const act = (node, action, id) => { node.type = 'button'; node.dataset.demoAction = action; if (id) node.dataset.demoId = id; return node; };
    const dot = source => { const node = el('i', 'ai-demo-dot'); node.style.background = state.data.sources[source].color; return node; };

    function kpi(value, label, accent) {
      const box = el('div', 'ai-demo-kpi' + (accent ? ' is-accent' : ''));
      box.append(el('strong', '', value), el('span', '', label)); return box;
    }

    function card(lead, current) {
      const node = act(el('button', 'ai-demo-card' + (lead.id === state.freshId ? ' is-fresh' : '')), 'open', lead.id);
      const row = el('span', 'ai-demo-card-row');
      const src = el('span', 'ai-demo-src'); src.append(dot(lead.source), state.data.sources[lead.source].label);
      row.append(src);
      const waiting = lead.stage === current.scenario.stages[0].id;
      node.append(row, el('strong', 'ai-demo-who', lead.client + ' · ' + lead.time), el('span', 'ai-demo-what', lead.title));
      if (lead.sum) node.append(el('span', 'ai-demo-sum', money(lead.sum)));
      node.append(el('span', 'ai-demo-due' + (waiting || /Нет ответа|2-й день/.test(lead.due) ? ' is-wait' : ''), lead.due));
      return node;
    }

    function drawer(current) {
      const lead = current.open; const host = q('[data-demo-drawer]');
      syncDrawerScroll(Boolean(lead));
      if (!lead) { host.replaceChildren(); host.hidden = true; return; }
      const previousPanel = host.querySelector('.ai-demo-drawer');
      const scrollTop = previousPanel?.dataset.demoLead === lead.id ? previousPanel.scrollTop : 0;
      host.hidden = false;
      const stages = current.scenario.stages; const index = stages.findIndex(stage => stage.id === lead.stage);
      const panel = el('div', 'ai-demo-drawer'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
      panel.dataset.demoLead = lead.id;
      panel.setAttribute('aria-labelledby', 'ai-demo-drawer-title');
      const close = act(el('button', 'ai-demo-close', '×'), 'close'); close.setAttribute('aria-label', 'Закрыть карточку');
      const src = el('p', 'ai-demo-src'); src.append(dot(lead.source), state.data.sources[lead.source].label + ' · ' + lead.time);
      const title = el('h4', '', lead.client + ': ' + lead.title); title.id = 'ai-demo-drawer-title';
      const steps = el('ol', 'ai-demo-steps');
      stages.forEach((stage, i) => { const step = el('li', i <= index ? 'is-done' : '', stage.label); if (i === index) step.setAttribute('aria-current', 'step'); steps.append(step); });
      const quote = el('blockquote', '', lead.message);
      const list = el('dl', 'ai-demo-fields');
      const details = analysis(lead);
      for (const [label, value] of details.facts) { const row = el('div'); row.append(el('dt', '', label), el('dd', '', value)); list.append(row); }
      const missing = el('div', 'ai-demo-clarify');
      missing.append(el('strong', '', 'Нужно уточнить'), el('p', '', details.clarify.join('. ') || 'Актуальность условий и согласование следующего шага.'));
      const human = el('p', 'ai-demo-human', 'Человек: ' + details.human);
      const ai = el('div', 'ai-demo-ai');
      ai.append(el('p', 'ai-demo-ai-k', 'Подготовленный черновик ответа'));
      if (lead.draftReady) {
        ai.append(el('p', 'ai-demo-draft', lead.draft));
        const check = act(el('button', 'ai-demo-btn ai-demo-check', lead.checked ? 'Проверка отмечена ✓' : 'Проверил сведения и условия'), 'check');
        check.disabled = Boolean(lead.checked); ai.append(check);
      } else ai.append(act(el('button', 'ai-demo-btn', 'Открыть черновик ответа'), 'draft'));
      const actions = el('div', 'ai-demo-actions');
      const nextStage = stages[index].next;
      if (nextStage) {
        const advance = act(el('button', 'ai-demo-btn is-primary', 'В этап «' + stages[index + 1].label + '» →'), 'advance');
        advance.disabled = Boolean(state.guide?.leadId === lead.id && !lead.checked); actions.append(advance);
      }
      else actions.append(el('span', 'ai-demo-final', 'Последний этап'));
      panel.append(close, src, title, steps, el('p', 'ai-demo-ai-k', 'Источник: учебное обращение и данные карточки'), quote,
        el('p', 'ai-demo-ai-k', 'Помощник выделил сведения'), list, missing, human, ai, actions,
        el('p', 'ai-demo-local', 'Меняется только этап в демонстрации. Бронь, оплату и отправку ответа это не подтверждает.'));
      host.replaceChildren(panel);
      panel.scrollTop = scrollTop;
    }

    function guide(current) {
      const host = q('[data-demo-guide]'); if (!host) return;
      const start = q('[data-demo-action="guide-start"]'); if (start) start.disabled = false;
      host.hidden = !state.guide;
      if (!state.guide) { host.replaceChildren(); return; }
      const step = state.guide.step;
      const titles = ['Выберите бизнес', 'Получили обращение', 'Выделили сведения', 'Открыли черновик', 'Проверили перед действием', 'Изменили этап'];
      const header = el('div', 'ai-guide-head');
      const title = el('h4', '', titles[step]); title.id = 'ai-guide-title';
      header.append(el('p', 'ai-demo-ai-k', 'Короткий проход · ' + (step + 1) + ' из 6'), title);
      const skip = act(el('button', 'ai-demo-btn', step === 5 ? 'Продолжить с доской' : 'Пропустить обучение'), 'guide-skip');
      header.append(skip); host.replaceChildren(header);
      const progress = el('ol', 'ai-guide-progress');
      titles.forEach((label, i) => { const item = el('li', i <= step ? 'is-done' : '', label); if (i === step) item.setAttribute('aria-current', 'step'); progress.append(item); });
      host.append(progress);
      const item = current.all.find(item => item.id === state.guide.leadId);
      if (step === 0) host.append(el('p', '', 'Выбран сценарий «' + current.scenario.label + '». Сменить его можно выше. Получите одно учебное обращение и пройдите с ним до следующего этапа.'),
        act(el('button', 'ai-demo-btn is-primary', 'Получить учебное обращение'), 'guide-next'));
      if (step === 1 && item) host.append(el('p', 'ai-demo-ai-k', state.data.sources[item.source].label + ' · ' + item.client),
        el('blockquote', '', item.message), el('p', '', 'Обращение уже появилось на этой доске. Помощник может разложить сообщение по полям карточки.'),
        act(el('button', 'ai-demo-btn is-primary', 'Посмотреть выделенные сведения'), 'guide-next'));
      if (step === 2 && item) {
        const details = analysis(item); const facts = el('dl', 'ai-demo-fields');
        for (const [label, value] of details.facts) { const row = el('div'); row.append(el('dt', '', label), el('dd', '', value)); facts.append(row); }
        host.append(el('p', 'ai-demo-ai-k', 'Из учебного источника'), facts,
          el('p', 'ai-demo-clarify', 'Уточнить: ' + (details.clarify.join('. ') || 'Актуальные условия и следующий шаг.')),
          el('p', 'ai-demo-human', 'Человек: ' + details.human),
          act(el('button', 'ai-demo-btn is-primary', 'Открыть черновик'), 'guide-next'));
      }
      if ((step === 3 || step === 4) && item) {
        host.append(el('p', '', step === 3 ? 'Помощник подготовил текст из известных сведений. В открытой карточке прочитайте черновик и отметьте проверку условий.' : 'Проверка отмечена. В карточке можно перевести заявку на следующий этап. В примере сообщения никуда не уходят.'));
        if (!current.open) host.append(act(el('button', 'ai-demo-btn', 'Вернуться к карточке'), 'open', item.id));
      }
      if (step === 5) host.append(el('p', '', 'Карточка перешла на следующий этап этой доски. В рабочем процессе сотрудник отдельно подтверждает договорённости и отправляет ответ. Продолжайте с другими заявками или смените бизнес.'));
    }

    function render(focusOpen) {
      const current = view(state);
      const reset = q('[data-demo-action="reset"]'); if (reset) reset.disabled = false;
      for (const node of root.querySelectorAll('[data-demo-action="scenario"]')) {
        node.disabled = false; node.setAttribute('aria-pressed', String(node.dataset.demoId === state.scenarioId));
      }
      q('[data-demo-for]').textContent = current.scenario.forText;
      q('[data-demo-channels]').textContent = current.scenario.channels;
      const request = q('[data-demo-request]'); if (request) request.dataset.requestContext = current.requestContext;
      const incoming = q('[data-demo-action="incoming"]');
      incoming.disabled = current.incomingLeft <= 0;
      incoming.textContent = current.incomingLeft > 0 ? 'Пришла новая заявка' : 'Новых заявок в примере нет';
      q('[data-demo-kpis]').replaceChildren(
        kpi(String(current.kpis.count), current.scenario.kpi.count),
        kpi(String(current.kpis.waiting), 'ждут ответа', current.kpis.waiting > 0),
        kpi(money(current.kpis.sum), current.scenario.kpi.sum),
        kpi(String(current.kpis.channels), 'каналов в одной ленте'));
      const chip = (id, label) => {
        const node = act(el('button', 'ai-demo-chip'), 'filter', id);
        node.setAttribute('aria-pressed', String(state.filter === id));
        if (id !== 'all') node.append(dot(id)); node.append(label); return node;
      };
      q('[data-demo-toolbar]').replaceChildren(chip('all', 'Все источники'), ...current.sources.map(id => chip(id, state.data.sources[id].label)));
      const stageNav = q('[data-demo-stages]');
      if (stageNav) stageNav.replaceChildren(...[{id: 'all', label: 'Все этапы'}, ...current.scenario.stages].map(stage => {
        const button = act(el('button', 'ai-demo-chip', stage.label), 'stage', stage.id);
        button.setAttribute('aria-pressed', String(state.stageFilter === stage.id)); return button;
      }));
      const board = q('[data-demo-board]'); board.classList.toggle('is-single-stage', state.stageFilter !== 'all');
      board.replaceChildren(...current.scenario.stages.filter(stage => state.stageFilter === 'all' || stage.id === state.stageFilter).map(stage => {
        const items = current.leads.filter(lead => lead.stage === stage.id);
        const column = el('section', 'ai-demo-col'); column.setAttribute('aria-label', stage.label);
        const head = el('h4', 'ai-demo-col-head'); head.append(el('span', '', stage.label), el('span', 'ai-demo-count', String(items.length)));
        column.append(head, ...items.map(lead => card(lead, current)));
        if (!items.length) column.append(el('p', 'ai-demo-empty', 'Пусто'));
        return column;
      }));
      guide(current);
      drawer(current);
      q('[data-demo-notice]').textContent = state.notice;
      if (focusOpen && current.open) q('.ai-demo-drawer .ai-demo-close')?.focus({preventScroll: true});
    }

    root.dataset.demoEnhanced = 'true'; render(false);
    const closeDrawer = () => {
      const before = state.openId; if (!before) return;
      state = transition(state, {type: 'close'}); render(false);
      root.querySelector('[data-demo-action="open"][data-demo-id="' + before + '"]')?.focus({preventScroll: true});
    };
    root.addEventListener('click', event => {
      if (event.target === q('[data-demo-drawer]')) { closeDrawer(); return; }
      const target = event.target.closest('button[data-demo-action]');
      if (!target || !root.contains(target) || target.disabled) return;
      const type = target.dataset.demoAction;
      if (type === 'close') { closeDrawer(); return; }
      const previousOpen = state.openId;
      state = transition(state, {type, id: target.dataset.demoId});
      render(type === 'open' || type === 'draft' || (type === 'guide-next' && state.openId));
      if (type === 'check') (q('[data-demo-action="advance"]') || q('[data-demo-action="close"]'))?.focus();
      else if (type === 'advance' && state.guide) q('[data-demo-action="guide-skip"]')?.focus({preventScroll: true});
      else if (type === 'advance' && previousOpen) q('[data-demo-action="open"][data-demo-id="' + previousOpen + '"]')?.focus({preventScroll: true});
      else if (['stage', 'filter'].includes(type)) q('[data-demo-action="' + type + '"][data-demo-id="' + target.dataset.demoId + '"]')?.focus({preventScroll: true});
      else if (type === 'guide-next') q('[data-demo-action="guide-next"]')?.focus({preventScroll: true});
      else if (type === 'guide-skip') q('[data-demo-action="guide-start"]')?.focus({preventScroll: true});
    });
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeDrawer();
      if (event.key !== 'Tab' || !state.openId) return;
      const nodes = [...q('[data-demo-drawer]').querySelectorAll('button:not(:disabled),a[href],input,select,textarea,[tabindex="0"]')];
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    return {getState: () => clone(state)};
  }

  global.FitaparAIDemo = {createState, view, transition, mount, validateData, scenarioFromSearch, analysis};
  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const root of document.querySelectorAll('[data-ai-demo]')) {
      try { mount(root); } catch { /* Одна сломанная демонстрация не должна останавливать остальную страницу. */ }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('click', event => {
  const trigger = event.target?.closest?.('[data-hook-test-request]'); if (!trigger) return;
  const task = document.querySelector('#brief-task'); if (!task) return;
  const topic = document.querySelector('#brief-topic');
  if (topic?.options && [...topic.options].some(option => option.value === 'ИИ-помощники') && topic.value !== 'ИИ-помощники') {
    topic.value = 'ИИ-помощники'; topic.dispatchEvent(new Event('input', {bubbles: true}));
  }
  const line = 'Хочу принять участие в бесплатном тесте хук-разбора для моего дела (5 разборов).';
  if (!task.value.includes(line)) { task.value = (task.value.trim() ? task.value.trim() + '\n\n' : '') + line; task.dispatchEvent(new Event('input', {bubbles: true})); }
});

// Переключение подготовленных материалов. Без JS все примеры доступны подряд.
(function () {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  function enhance(root, kind) {
    const prefix = kind === 'uses' ? 'uses' : 'hook';
    const tabs = root.querySelector('[data-' + prefix + '-tabs]');
    if (!tabs) return;
    const buttons = [...tabs.querySelectorAll('[data-' + prefix + '-tab]')];
    const panels = [...root.querySelectorAll('[data-' + prefix + '-panel]')];
    const key = prefix + 'Tab', panelKey = prefix + 'Panel';
    if (!buttons.length || !panels.length) return;
    const show = id => {
      if (!panels.some(panel => panel.dataset[panelKey] === id)) return;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset[key] === id));
      for (const panel of panels) panel.hidden = panel.dataset[panelKey] !== id;
    };
    tabs.hidden = false; root.classList.add('is-tabbed');
    tabs.addEventListener('click', event => { const button = event.target.closest('[data-' + prefix + '-tab]'); if (button && tabs.contains(button)) show(button.dataset[key]); });
    tabs.addEventListener('keydown', event => {
      const index = buttons.indexOf(event.target);
      if (index < 0 || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const offset = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + offset + buttons.length) % buttons.length;
      buttons[next].focus(); show(buttons[next].dataset[key]);
    });
    show(panels[0].dataset[panelKey]);
  }
  for (const root of document.querySelectorAll('[data-uses]')) enhance(root, 'uses');
  for (const root of document.querySelectorAll('[data-hook-results]')) enhance(root, 'hook');
})();

// Калькулятор «Вы задумали баню». Логика повторяет estimateBath из data/bath-calc.mjs (сверяется тестом).
(function (global) {
  'use strict';
  function estimate(input, data) {
    const size = data.sizes.find(item => item.id === input.size);
    const material = data.materials.find(item => item.id === input.material);
    const region = data.regions.find(item => item.id === input.region);
    const level = Number(input.level);
    if (!size || !material || !region || ![0, 1, 2].includes(level)) throw new Error('Неверные параметры расчёта');
    const area = size.w * size.l;
    const terraceM2 = input.terrace ? Math.max(0, Math.min(40, Number(input.terraceM2) || data.terraceDefaultM2)) : 0;
    const round = value => Math.round(value / 10000) * 10000;
    const building = round(area * material.perM2[level] * region.coef);
    const stove = round(data.stove[level] * region.coef);
    const terrace = round(terraceM2 * data.terracePerM2[level] * region.coef);
    const total = building + stove + terrace;
    const low = round(area * material.perM2[0] * region.coef + data.stove[0] * region.coef + terraceM2 * data.terracePerM2[0] * region.coef);
    const high = round(area * material.perM2[2] * region.coef + data.stove[2] * region.coef + terraceM2 * data.terracePerM2[2] * region.coef);
    return {area, terraceM2, building, stove, terrace, total, low, high, perM2: Math.round(total / area / 1000) * 1000, size, material, region};
  }
  const rub = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  // Копия planSvg из data/bath-calc.mjs (тест сверяет вывод).
  const roomTone = name => name.startsWith('Парная') ? 'steam' : /Моечная|Санузел|душ/.test(name) ? 'wash' : /отдыха|Предбанник/.test(name) ? 'rest' : 'other';
  const fmt = value => String(Math.round(value * 10) / 10).replace('.', ',');
  const esc = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  /** Типовой план бани в виде SVG-строки. Та же функция есть в bath-calc.js (сверяется тестом). */
  function planSvg(size, {terrace = false, terraceM2 = 6} = {}) {
    const h = size.w, w = size.l, pad = 0.7;
    const tDepth = terrace ? Math.min(2.5, terraceM2 / w) : 0;
    const rooms = size.plan.map(([name, x, y, rw, rh]) => {
      const stove = name === 'Парная' ? `<rect class="pl-stove" x="${x + rw - 0.75}" y="${y + 0.15}" width="0.6" height="0.6" rx="0.05"/>` : '';
      return `<g class="pl-room pl-${roomTone(name)}"><rect x="${x}" y="${y}" width="${rw}" height="${rh}"/>${stove}<text class="pl-name${rw < 1.7 ? ' pl-sm' : ''}" x="${x + rw / 2}" y="${y + rh / 2 - 0.05}">${esc(name)}</text><text class="pl-area" x="${x + rw / 2}" y="${y + rh / 2 + 0.32}">${fmt(rw * rh)} м²</text></g>`;
    }).join('');
    const terraceRect = tDepth ? `<g class="pl-room pl-terrace"><rect x="0" y="${h}" width="${w}" height="${fmt(tDepth).replace(',', '.')}"/><text class="pl-area" x="${w / 2}" y="${h + tDepth / 2 + 0.12}">Терраса ${fmt(terraceM2)} м²</text></g>` : '';
    const dims = `<line class="pl-dim" x1="0" y1="-0.35" x2="${w}" y2="-0.35"/><text class="pl-dim-t" x="${w / 2}" y="-0.48">${w} м</text><line class="pl-dim" x1="-0.35" y1="0" x2="-0.35" y2="${h}"/><text class="pl-dim-t" x="-0.48" y="${h / 2}" transform="rotate(-90 -0.48 ${h / 2})">${h} м</text>`;
    return `<svg class="bc-plan" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + tDepth + pad * 2}" role="img" aria-label="Типовой план бани ${h} × ${w} м">${rooms}${terraceRect}<rect class="pl-wall" x="0" y="0" width="${w}" height="${h}"/>${dims}</svg>`;
  }

  const planTitle = (size, area) => `${size.layout ? 'Эскиз планировки' : size.title}, ${size.w} × ${size.l} м · ${area} м²`;
  const planNote = size => `${size.layout?.grossDimensions ? 'Размерный эскиз 5 × 8 м: 40 м² по наружному габариту, 33,53 м² помещений. Стены 200 мм и перегородки 100 мм — проектные допущения.' : size.layout ? 'Эскиз планировки ' + size.w + ' × ' + size.l + ' м по визуализации.' : 'Типовая схема для обсуждения.'} Размеры и проёмы уточняем при проектировании. Полезную ширину полка подбираем от 900 до 1200 мм; здесь 1000 мм. Проходы, подход мастера и печь проверяем по объекту.`;

  function mount(root) {
    const data = JSON.parse(root.querySelector('[data-bc-data]').textContent);
    const form = root.querySelector('[data-bc-form]');
    const q = selector => root.querySelector(selector);
    const read = () => {
      const f = new FormData(form);
      return {size: f.get('size'), material: f.get('material'), level: f.get('level'), region: f.get('region'), terrace: f.get('terrace') === 'on'};
    };
    let last;
    function render() {
      const input = read();
      const e = estimate(input, data);
      last = {input, e};
      q('[data-bc-total]').textContent = '≈ ' + rub(e.total);
      q('[data-bc-range]').textContent = 'Диапазон по сохранённым ставкам: от ' + rub(e.low) + ' до ' + rub(e.high);
      q('[data-bc-building-label]').textContent = 'Баня ' + e.area + ' м² под ключ';
      q('[data-bc-building]').textContent = rub(e.building);
      q('[data-bc-stove]').textContent = rub(e.stove);
      q('[data-bc-terrace-row]').hidden = !e.terrace;
      q('[data-bc-terrace]').textContent = rub(e.terrace);
      q('[data-bc-rooms]').textContent = e.size.rooms.join(' · ');
      q('[data-bc-size-title]').textContent = e.size.title;
      const drawing = global.FitaparBathDrawing;
      q('[data-bc-plan]').innerHTML = drawing ? drawing.drawingSvg(e.size, {terrace: e.terrace > 0, terraceM2: e.terraceM2}) : planSvg(e.size, {terrace: e.terrace > 0, terraceM2: e.terraceM2});
      q('[data-bc-plan-title]').textContent = planTitle(e.size, e.area);
      q('[data-bc-plan-note]').textContent = planNote(e.size);
    }
    form.addEventListener('change', render);
    function selectAudience(name) {
      for (const button of root.querySelectorAll('[data-bc-who]')) button.setAttribute('aria-pressed', String(button.dataset.bcWho === name));
      for (const panel of root.querySelectorAll('[data-bc-panel]')) panel.hidden = panel.dataset.bcPanel !== name;
    }
    for (const button of root.querySelectorAll('[data-bc-who]')) button.addEventListener('click', () => selectAudience(button.dataset.bcWho));
    const isCalculatorAnchor = hash => hash === '#' + root.id || hash === '#' + root.id + '-calculator';
    const revealCalculator = () => { if (isCalculatorAnchor(global.location?.hash)) selectAudience('self'); };
    // A direct calculator link must reopen it after a visitor selected a different task.
    global.addEventListener('hashchange', revealCalculator);
    document.addEventListener('click', event => {
      const link = event.target.closest?.('a[href]');
      if (!link) return;
      const url = new URL(link.href, document.baseURI);
      if (url.origin === global.location.origin && url.pathname === global.location.pathname && isCalculatorAnchor(url.hash)) selectAudience('self');
    });
    let lastTransferredEstimate;
    const fill = (text, replaceText) => {
      const audience = root.querySelector('[data-bc-who][aria-pressed="true"]')?.dataset.bcWho || 'self';
      const selectedTopic = {
        self: 'Концепция и строительство',
        business: 'Концепция и строительство',
        existing: 'Развитие банного бизнеса',
        builder: 'Строительная или отделочная компания'
      }[audience] || 'Концепция и строительство';
      const task = document.querySelector('#brief-task');
      if (!task) return false;
      const paragraphs = task.value.trim().split(/\n\s*\n/).filter(Boolean);
      const previousEstimate = paragraphs.includes(replaceText) ? replaceText : undefined;
      if (global.FitaparBrief?.addContext) {
        return global.FitaparBrief.addContext({topic: selectedTopic, text, replaceText: previousEstimate});
      }
      const remaining = paragraphs.filter(paragraph => paragraph !== previousEstimate);
      if (!remaining.includes(text)) remaining.push(text);
      const value = remaining.join('\n\n');
      if (task.maxLength > 0 && value.length > task.maxLength) return false;
      const topic = document.querySelector('#brief-topic');
      if (topic && [...topic.options].some(option => option.value === selectedTopic)) {
        topic.value = selectedTopic;
        topic.dispatchEvent(new Event('change', {bubbles: true}));
      }
      task.value = value;
      task.dispatchEvent(new Event('input', {bubbles: true}));
      return true;
    };
    q('[data-bc-cta]').addEventListener('click', () => {
      const {input, e} = last;
      const level = data.levels.find(item => String(item.id) === String(input.level)).name;
      const text = `Хочу баню для себя: ${e.size.w} × ${e.size.l} (${e.area} м²), ${e.material.name.toLowerCase()}, уровень «${level}», ${e.region.name}${e.terrace ? ', с террасой' : ''}. Ориентир на сайте ≈ ${rub(e.total)}. Нужен точный расчёт. ${data.comfort?.brief || ''}`.trim();
      if (fill(text, lastTransferredEstimate)) lastTransferredEstimate = text;
    });
    for (const link of root.querySelectorAll('[data-bc-fill]')) link.addEventListener('click', () => fill([link.dataset.bcFill,data.comfort?.brief].filter(Boolean).join(' ')));
    render();
    revealCalculator();
  }

  global.FitaparBathCalc = {estimate, planSvg};
  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const root of document.querySelectorAll('[data-bath-calc]')) {
      try { mount(root); } catch { /* Без скрипта виден расчёт по умолчанию. */ }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

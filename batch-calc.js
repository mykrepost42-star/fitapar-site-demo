// 01.12.2026: предварительный расчёт партии одежды. Только прайс; сроки не называем.
(() => {
  const root = document.querySelector('[data-batch-calc]');
  if (!root) return;
  let book;
  try { book = JSON.parse(root.querySelector('[data-batch-prices]').textContent); } catch { return; }
  const rows = root.querySelector('[data-batch-rows]');
  const total = root.querySelector('[data-batch-total]');
  const send = root.querySelector('[data-batch-send]');
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const whole = (input, min, max) => {
    const value = Math.floor(Number(input.value));
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  };
  const cell = text => { const td = document.createElement('td'); td.textContent = text; return td; };

  function collect() {
    const lines = new Map();
    root.querySelectorAll('[data-batch-role]').forEach(role => {
      const people = whole(role.querySelector('[data-batch-people]'), 0, 500);
      const sets = whole(role.querySelector('[data-batch-sets]'), 1, 10);
      const model = role.querySelector('[data-batch-model]').value;
      if (!people) return;
      const name = role.querySelector('.batch-role-name strong').textContent;
      const line = lines.get(model) || {model, qty: 0, roles: []};
      lines.set(model, {...line, qty: line.qty + people * sets, roles: [...line.roles, `${name}: ${people} чел. × ${sets}`]});
    });
    return [...lines.values()];
  }

  function render() {
    const lines = collect();
    rows.replaceChildren();
    let sum = 0;
    if (!lines.length) {
      const tr = document.createElement('tr');
      const td = cell('Укажите количество людей хотя бы для одной роли.');
      td.colSpan = 4; tr.append(td); rows.append(tr);
    }
    for (const line of lines) {
      const priced = book.models[line.model];
      const tr = document.createElement('tr');
      tr.append(cell(priced ? priced.title : 'Шапки со знаком бани'), cell(String(line.qty)), cell(priced ? money(priced.amount) : 'по запросу'), cell(priced ? money(priced.amount * line.qty) : 'по запросу'));
      rows.append(tr);
      if (priced) sum += priced.amount * line.qty;
    }
    total.textContent = sum ? money(sum) : '–';
    const zones = [...root.querySelectorAll('[data-batch-zone]:checked')].map(box => box.value);
    const sizes = root.querySelector('[data-batch-sizes]').value.trim().slice(0, 400);
    const summary = [
      `Объект: ${root.querySelector('[data-batch-object]').value}.`,
      zones.length ? `Зоны: ${zones.join(', ')}.` : '',
      ...lines.map(line => `${book.models[line.model]?.title || 'Шапки со знаком бани'} – ${line.qty} шт. (${line.roles.join('; ')}).`),
      sizes ? `Размеры: ${sizes}.` : 'Размеры: нужна таблица мерок.',
      `Брендирование: ${root.querySelector('[data-batch-branding]').value}.`,
      sum ? `Предварительно по прайсу: ${money(sum)} без нанесения, упаковки и доставки.` : ''
    ].filter(Boolean).join(' ');
    send.dataset.requestContext = lines.length ? `Прошу коммерческое предложение на партию одежды. ${summary}` : 'Хочу рассчитать партию одежды для бани.';
  }

  root.addEventListener('input', render);
  root.addEventListener('change', render);
  render();
})();

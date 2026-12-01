// 01.12.2026: бриф коммерческой бани. Собирает ответы в текст заявки, без расчёта стоимости.
(() => {
  const root = document.querySelector('[data-commercial-brief]');
  if (!root) return;
  const summary = root.querySelector('[data-brief-summary]');
  const send = root.querySelector('[data-brief-send]');

  function render() {
    const parts = [];
    root.querySelectorAll('[data-brief-field]').forEach(field => {
      const value = field.value.trim().slice(0, 80);
      if (value && !(field.type === 'number' && Number(value) <= 0)) parts.push(`${field.dataset.briefField}: ${value}`);
    });
    const groups = new Map();
    root.querySelectorAll('[data-brief-check]:checked').forEach(box => {
      const name = box.dataset.briefCheck;
      groups.set(name, [...(groups.get(name) || []), box.value]);
    });
    groups.forEach((values, name) => parts.push(`${name}: ${values.join(', ')}`));
    const text = parts.join('. ') + '.';
    summary.textContent = parts.length > 2 ? text : 'Заполните хотя бы формат и масштаб.';
    send.dataset.requestContext = `Бриф коммерческой бани. ${text}`;
  }

  root.addEventListener('input', render);
  root.addEventListener('change', render);
  render();
})();

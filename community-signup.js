// Кнопки записи на «Жогово»: подставляют текст заявки в форму обращения.
document.addEventListener('click', event => {
  const link = event.target.closest('[data-signup]');
  if (!link) return;
  const task = document.querySelector('#brief-task');
  const topic = document.querySelector('#brief-topic');
  const city = document.querySelector('#brief-city');
  if (!task) return;
  if (topic && [...topic.options].some(option => option.value === 'Банное сообщество и события')) topic.value = 'Банное сообщество и события';
  if (city && !city.value.trim()) city.value = 'Кемерово';
  task.value = link.dataset.signup;
  task.dispatchEvent(new Event('input', { bubbles: true }));
  window.setTimeout(() => task.focus({ preventScroll: true }), 400);
});

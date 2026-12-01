// Экспресс-анкета по одному вопросу (правка Нади 24.11.2026).
// После ответа анкета сама переходит к следующему вопросу; стрелки листают назад и вперёд.
// Если проверка находит пропуск и ставит фокус на скрытый вопрос, он сразу показывается.
// Без JS все вопросы видны списком.
(() => {
  const ADVANCE_DELAY_MS = 350;

  function setup(section) {
    const form = section.querySelector('[data-business-diagnostic-form]');
    const stepper = section.querySelector('[data-bd-stepper]');
    if (!form || !stepper) return;
    const questions = [...form.querySelectorAll('.business-diagnostic-question')];
    if (questions.length < 2) return;
    const count = stepper.querySelector('[data-bd-count]');
    let index = 0;

    const show = next => {
      index = Math.max(0, Math.min(questions.length - 1, next));
      questions.forEach((question, i) => question.classList.toggle('is-current', i === index));
      count.textContent = 'Вопрос ' + String(index + 1).padStart(2, '0') + ' из ' + questions.length;
    };

    section.classList.add('is-stepped');
    stepper.hidden = false;
    show(0);
    stepper.querySelector('[data-bd-prev]').addEventListener('click', () => show(index - 1));
    stepper.querySelector('[data-bd-next]').addEventListener('click', () => show(index + 1));
    // Перед проверкой ответов показываем первый пропущенный вопрос, чтобы фокус попал на видимое поле.
    section.addEventListener('click', event => {
      if (!event.target.closest?.('[data-business-diagnostic-evaluate]')) return;
      const missing = questions.findIndex(question => !question.querySelector('select')?.value);
      if (missing >= 0) show(missing);
    }, true);
    questions.forEach((question, i) => {
      const field = question.querySelector('select');
      field?.addEventListener('change', () => {
        if (field.value && i === index && i < questions.length - 1) setTimeout(() => show(i + 1), ADVANCE_DELAY_MS);
      });
      field?.addEventListener('focus', () => { if (i !== index) show(i); });
    });
  }

  document.querySelectorAll('[data-business-diagnostic]').forEach(setup);
})();

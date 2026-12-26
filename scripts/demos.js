'use strict';

// Каждое демо создаётся один раз. Состояние хранится в элементах этой вкладки.
function createList(panel, title) {
  const heading = document.createElement('h3');
  heading.textContent = title;
  const list = document.createElement('ul');
  panel.append(heading, list);
  return list;
}

function entry(title, note = '') {
  const item = document.createElement('li');
  const label = document.createElement('div');
  const detail = document.createElement('small');
  detail.textContent = note;
  label.append(title, detail);
  item.append(label);
  return item;
}

function addButton(container, label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => onClick(button));
  container.append(button);
  return button;
}

function input(name, label, placeholder, optional = false) {
  return `<label>${label}<input type="text" name="${name}" placeholder="${placeholder}"
    maxlength="120" ${optional ? '' : 'required pattern=".*\\S.*"'}></label>`;
}

function createForm(panel, fields, submitText, save) {
  const form = document.createElement('form');
  form.innerHTML = fields + `<button class="btn primary">${submitText}</button><p role="status"></p>`;
  const status = form.querySelector('[role="status"]');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const message = save(key => values.get(key).trim());
    if (!message) return;
    form.reset();
    status.textContent = message;
  });
  form.addEventListener('input', () => { status.textContent = ''; });
  panel.prepend(form);
  return form;
}

function repairDemo(panel) {
  const jobs = createList(panel, 'Заявки');
  const stages = ['Принято', 'В работе', 'Готово', 'Выдано'];
  function addJob(title, stage) {
    const row = entry(title, stages[stage]);
    const status = row.querySelector('small');
    status.setAttribute('aria-live', 'polite');
    addButton(row, stages[stage + 1], button => {
      stage++;
      status.textContent = stages[stage];
      if (stage === stages.length - 1) button.remove();
      else button.textContent = stages[stage + 1];
    });
    jobs.prepend(row);
  }
  addJob('Ноутбук, чистка', 2);
  addJob('iPhone 11, экран', 1);
  createForm(panel, input('job', 'Устройство и поломка', 'Телефон, разбит экран'),
    'Принять заявку', value => {
      addJob(value('job'), 0);
      return 'Заявка принята';
    });
}

function choices(form, options, label, caption, message) {
  let selected = null;
  const group = form.querySelector('fieldset');
  const status = form.querySelector('[role="status"]');
  function select(button) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = button;
    selected?.setAttribute('aria-pressed', 'true');
    status.textContent = '';
  }
  for (const option of options) {
    const button = addButton(group, caption(option), select);
    button.setAttribute('aria-label', label(option));
    button.setAttribute('aria-pressed', 'false');
    button.value = option;
  }
  return () => {
    const result = selected;
    select(null);
    if (!result) status.textContent = message;
    return result;
  };
}

function barberDemo(panel) {
  const bookings = createList(panel, 'Записи мастера');
  bookings.append(entry('11:00 — Алексей'));
  const fields = '<fieldset><legend>Время записи</legend></fieldset>' + input('client', 'Ваше имя', 'Иван');
  const form = createForm(panel, fields, 'Записаться', value => {
    const slot = getSlot();
    if (!slot) return;
    slot.disabled = true;
    bookings.append(entry(slot.value + ' — ' + value('client')));
    return 'Запись на ' + slot.value + ' добавлена';
  });
  const getSlot = choices(form, ['11:00', '12:00', '14:00', '16:30'], String, String, 'Выберите время');
  form.querySelector('fieldset button').disabled = true;
}

function cafeDemo(panel) {
  const reviews = createList(panel, 'Отзывы гостей');
  reviews.append(entry('★★★★★', 'Отличный раф!'));
  const fields = '<fieldset class="stars"><legend>Как вам у нас?</legend></fieldset>'
    + input('review', 'Комментарий', 'Необязательно', true);
  const form = createForm(panel, fields, 'Отправить отзыв', value => {
    const score = getScore();
    if (!score) return;
    reviews.prepend(entry('★'.repeat(Number(score.value)), value('review')));
    return 'Отзыв добавлен';
  });
  const getScore = choices(form, [1, 2, 3, 4, 5], n => n + ' из 5', () => '★', 'Выберите оценку');
}

function tutorDemo(panel) {
  const lessons = createList(panel, 'Занятия');
  function addLesson(studentName, time, paid) {
    const row = entry(studentName, time);
    function showPayment(button) {
      button.textContent = paid ? 'Оплачено' : 'Не оплачено';
      button.setAttribute('aria-pressed', String(paid));
    }
    const payment = addButton(row, '', button => {
      paid = !paid;
      showPayment(button);
    });
    showPayment(payment);
    lessons.append(row);
  }
  addLesson('Маша', 'Пн 16:00', true);
  addLesson('Дима', 'Ср 18:00', false);
  const fields = input('pupil', 'Имя ученика', 'Анна') + input('time', 'День и время', 'Чт 17:00');
  createForm(panel, fields, 'Добавить занятие', value => {
    addLesson(value('pupil'), value('time'), false);
    return 'Занятие добавлено';
  });
}

const demos = new Map([
  ['#repair', repairDemo],
  ['#barber', barberDemo],
  ['#cafe', cafeDemo],
  ['#tutor', tutorDemo],
]);
const modal = document.querySelector('dialog');
const panels = new Map();

function displayProject() {
  const hash = location.hash;
  const project = student.projects.find(item => item.link === hash);
  if (!project || !demos.has(hash)) {
    modal.close();
    return;
  }
  if (!panels.has(hash)) {
    const panel = document.createElement('div');
    demos.get(hash)(panel);
    panels.set(hash, panel);
  }
  document.getElementById('demo-title').textContent = project.title;
  document.getElementById('demo').replaceChildren(panels.get(hash));
  modal.showModal();
  modal.scrollTop = 0;
}

function dismissProject(event) {
  event.preventDefault();
  modal.close();
  if (history.state?.fromProjects) history.back();
  else history.replaceState(null, '', location.href.split('#')[0]);
}

modal.querySelector('.square').addEventListener('click', dismissProject);
modal.addEventListener('cancel', dismissProject);

document.querySelectorAll('#projects a').forEach(link => {
  link.addEventListener('click', event => {
    if (!demos.has(link.getAttribute('href')) || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState({ fromProjects: true }, '', link.hash);
    displayProject();
  });
});
window.addEventListener('hashchange', displayProject);
displayProject();

'use strict';

const page = document.body.dataset.page;
const root = page === 'home' ? './' : '../';
const profile = { ...student, name: [student.firstName, student.lastName].join(' ').trim() };
const pages = { home: 'Главная', resume: 'Резюме', services: 'Услуги', materials: 'Материалы' };

function renderLayout() {
  const links = Object.entries(pages).map(([key, title]) => {
    const current = page === key ? ' aria-current="page"' : '';
    const directory = key === 'home' ? '' : key + '/';
    return `<a href="${root}${directory}index.html"${current}>${title}</a>`;
  }).join('');
  const brand = `<a class="brand" href="${root}index.html">
    <img src="${root}assets/images/mark.svg" width="38" height="37" alt="">
    <span data-field="name"></span></a>`;
  document.querySelector('header').innerHTML = `
    <a class="skip" href="#main">К содержанию</a>
    <div class="wrap bar">
      ${brand}
      <nav id="nav" aria-label="Основное меню">${links}</nav>
      <a class="contact-link" href="${root}contact/index.html">
        <span data-icon="plane"></span>Связаться
      </a>
      <button class="toggle square" aria-expanded="false" aria-label="Меню" aria-controls="nav">
        <span data-icon="menu"></span><span data-icon="close"></span>
      </button>
    </div>`;
  if (page !== 'contact') {
    document.querySelector('main').insertAdjacentHTML('beforeend', `
      <section class="invite">
        <div class="wrap">
          <div><h2>Обсудим задачу?</h2><p data-field="contactPrompt"></p></div>
          <a class="btn primary" href="${root}contact/index.html">Связаться <span data-icon="diagonal"></span></a>
        </div>
      </section>`);
  }
  document.querySelector('footer').innerHTML = `
    <div class="wrap bottom">
      <div>${brand}<p data-field="city"></p></div>
      <nav aria-label="Разделы сайта">${links}</nav>
      <div data-contacts></div>
    </div>`;
}

function setupMenu() {
  const button = document.querySelector('.toggle');
  const menu = document.getElementById('nav');
  function toggle(open) {
    button.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  }
  button.addEventListener('click', () => toggle(!menu.classList.contains('open')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      toggle(false);
      button.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!button.contains(event.target)) toggle(false);
  });
  document.querySelector('header').addEventListener('focusout', event => {
    if (!event.currentTarget.contains(event.relatedTarget)) toggle(false);
  });
}

function fillFields(container, values) {
  for (const field of container.querySelectorAll('[data-field]')) {
    field.textContent = values[field.dataset.field];
  }
}

function setProject(link, project) {
  const cover = link.querySelector('.cover');
  if (cover) cover.src = root + project.image;
  if (project.link.startsWith('#')) {
    link.href = page === 'home' ? project.link : root + 'index.html' + project.link;
  } else if (project.link.startsWith('https://')) {
    link.href = project.link;
  }
}

function renderArticle(article, paragraphs) {
  for (const text of paragraphs) {
    const p = document.createElement('p');
    p.textContent = text;
    article.append(p);
  }
}

function renderList(list) {
  const key = list.dataset.list;
  if (!profile[key].length) {
    const section = list.closest('[data-group], section');
    if (section) section.hidden = true;
    else list.textContent = list.dataset.empty;
    return;
  }
  const template = list.querySelector('template');
  for (const item of profile[key]) {
    const row = template.content.cloneNode(true);
    fillFields(row, typeof item === 'string' ? { text: item } : item);
    if (key === 'projects') setProject(row.querySelector('a'), item);
    if (key === 'materials') renderArticle(row.querySelector('article'), item.paragraphs);
    list.append(row);
  }
}

function renderContacts() {
  const telegram = profile.telegram.trim().replace(/^@/, '');
  const email = profile.email.trim();
  const links = [];
  if (telegram) links.push(['https://t.me/' + encodeURIComponent(telegram), '@' + telegram, 'plane']);
  if (email) links.push(['mailto:' + email, email, 'mail']);
  for (const container of document.querySelectorAll('[data-contacts]')) {
    for (const [url, label, icon] of links) {
      const a = document.createElement('a');
      a.href = url;
      a.className = 'text-link';
      a.innerHTML = `<span data-icon="${icon}"></span>`;
      a.append(label);
      container.append(a);
    }
    if (!links.length) container.textContent = 'Контакты пока не указаны.';
  }
  const button = document.getElementById('copy');
  if (button) setupCopyButton(button, links);
}

function setupCopyButton(button, links) {
  if (!links.length) {
    button.hidden = true;
    return;
  }
  const contact = links[0][1];
  button.addEventListener('click', async () => {
    const status = document.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(contact);
      status.textContent = 'Скопировано';
    } catch {
      status.textContent = 'Скопируйте вручную — ' + contact;
    }
  });
}

function drawIcons() {
  const paths = {
    diagonal: 'M6 18 18 6M6 6h12v12',
    right: 'M3 12h18m-7-7 7 7-7 7',
    plane: 'M21 3 3 10l7 3 3 7 8-17ZM10 13l6-5',
    file: 'M14 2H5v20h14V7l-5-5Zm0 0v6h5M9 12h6m-6 4h6',
    menu: 'M3 5h18M3 12h18M3 19h18',
    close: 'M5 5l14 14M5 19 19 5',
    plus: 'M4 12h16M12 4v16',
    copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
    mail: 'M2 5h20v14H2zM2 5l10 8L22 5',
  };
  for (const icon of document.querySelectorAll('[data-icon]')) {
    icon.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="${paths[icon.dataset.icon]}"/></svg>`;
  }
}

document.title = profile.name + ' — ' + (page === 'home' ? profile.role : document.title);
renderLayout();
fillFields(document, profile);
document.querySelectorAll('[data-list]').forEach(renderList);
if (!profile.projects.length) document.querySelector('a[href$="#projects"]')?.remove();
renderContacts();
drawIcons();
setupMenu();
document.getElementById('print')?.addEventListener('click', () => window.print());

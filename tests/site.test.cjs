const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const home = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
let browser, page, errors;
const button = name => page.getByRole('button', { name, exact: true });
const dialog = () => page.getByRole('dialog');

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(async () => browser.close());
beforeEach(async () => {
  page = await browser.newPage();
  page.setDefaultTimeout(2500);
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url()));
});
afterEach(async () => {
  await page.close();
  assert.deepEqual(errors, []);
});

test('Главная работает с диска и открывает четыре проекта', async () => {
  await page.goto(home);
  assert.match(await page.title(), /Виталий Лешок/);
  assert.equal(await page.locator('#projects a').count(), 4);
  await page.getByRole('link', {name: /Мастерская/}).first().click();
  await dialog().waitFor();
  await page.keyboard.press('Escape');
  await dialog().waitFor({ state: 'hidden' });
  await page.waitForURL(home);
});

test('Меню и контакты на узком экране', async () => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(home);
  const cta = page.locator('.contact-link');
  assert.ok(await cta.evaluate(a => a.offsetHeight < 45), 'Контакт в одну строку');
  for (const [label, slug] of [['Резюме','resume'], ['Услуги','services'], ['Материалы','materials'], ['Связаться','contact'], ['Главная','']]) {
    const link = page.locator('header').getByRole('link', {name: label, exact: true, includeHidden: true});
    if (!await link.isVisible()) await button('Меню').click();
    await link.click();
    assert.equal(page.url(), new URL(slug ? slug+'/index.html' : 'index.html', home).href);
    assert.ok(await page.locator('h1').isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.locator('a[href="https://t.me/vxidov"]').count());
  }
});

test('Студент может заменить данные, убрать списки и добавить внешний проект', async () => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route('**/student.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      const student = {
        firstName: 'Александра', lastName: 'Александрова-Михайлова',
        telegram: '', email: 'alexandra@example.org', role: 'Студент',
        headline: 'Разрабатываю интерфейсы', intro: 'Учусь на первом курсе',
        city: 'Томск', about: 'Изучаю вёрстку', approach: '', contactPrompt: '',
        projects: [{ title: 'Визитка', description: 'Сайт', image: 'assets/images/cafe.webp',
                     link: 'https://example.org/' }],
        services: [], materials: [], education: [], skills: [],
      };
    `,
  }));
  await page.goto(home);
  assert.match(await page.title(), /Александра/);
  assert.equal(await page.locator('#projects a').getAttribute('href'), 'https://example.org/');
  assert.ok(await page.getByText('Изучаю вёрстку').isVisible());
  assert.equal(await page.locator('a[href^="https://t.me/"]').count(), 0);
  assert.ok(await page.locator('a[href="mailto:alexandra@example.org"]').isVisible());
  assert.ok(await page.getByRole('heading', {name:'Чем могу помочь'}).count() === 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto(new URL('services/index.html', home).href);
  assert.ok(await page.getByText('Пока нет услуг.').isVisible());
  await page.goto(new URL('materials/index.html', home).href);
  assert.ok(await page.getByText('Пока нет заметок.').isVisible());
});

test('Контакт можно скопировать даже без разрешения на буфер обмена', async () => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto(new URL('contact/index.html', home).href);
  await button('Скопировать контакт').click();
  assert.match(await page.getByRole('status').innerText(), /вручную.*@vxidov/);
});

test('Переход назад из демо, вперёд и на другое демо сохраняет список', async () => {
  await page.goto(home);
  await page.getByRole('link', {name: /Мастерская/}).first().click();
  await dialog().getByLabel('Устройство и поломка').fill('Плеер');
  await button('Принять заявку').click();
  await page.goBack();
  await dialog().waitFor({ state: 'hidden' });
  await page.goForward();
  await dialog().waitFor();
  assert.match(await dialog().innerText(), /Плеер/);
  await page.goto(home + '#cafe');
  await dialog().getByLabel('Комментарий').waitFor();
  await page.goto(home + '#projects');
  await dialog().waitFor({ state: 'hidden' });
});

test('Материал открывается с клавиатуры, в режиме печати нет меню', async () => {
  await page.goto(new URL('materials/index.html', home).href);
  const first = page.locator('summary').first();
  await first.focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('article p').first().isVisible());
  await page.goto(new URL('resume/index.html', home).href);
  await page.emulateMedia({media: 'print'});
  assert.ok(await page.locator('header').isHidden());
  assert.ok(await page.getByRole('heading', {name:'Образование'}).isVisible());
  assert.ok(await page.locator('main [data-contacts]').isVisible());
});

test('Мастерская показывает введённый текст и ведёт заказ до выдачи', async () => {
  await page.goto(home+'#repair');
  const input = dialog().getByLabel('Устройство и поломка');
  await input.fill('   ');
  await button('Принять заявку').click();
  assert.equal(await dialog().getByRole('listitem').count(), 2);
  await input.fill('Экран <b>планшета</b>');
  await button('Принять заявку').click();
  const row = dialog().getByRole('listitem').first();
  assert.match(await row.innerText(), /<b>планшета<\/b>/);
  for (const status of ['Принято', 'В работе', 'Готово']) {
    assert.ok((await row.innerText()).includes(status));
    await row.getByRole('button').click();
  }
  assert.match(await row.innerText(), /Выдано/);
  assert.equal(await row.getByRole('button').count(), 0);
});

test('Барбершоп блокирует повторы, запись живёт до перезагрузки', async () => {
  await page.goto(home+'#barber');
  assert.ok(await button('11:00').isDisabled());
  await button('12:00').click();
  await dialog().getByLabel('Ваше имя').fill('Нина');
  await button('Записаться').click();
  assert.ok(await button('12:00').isDisabled());
  assert.match(await dialog().innerText(), /12:00 — Нина/);
  await button('Закрыть').click();
  await page.getByRole('link', { name: /Барбершоп/ }).first().click();
  assert.ok(await button('12:00').isDisabled());
  await page.reload();
  assert.ok(await button('12:00').isEnabled());
});

test('Кафе принимает отзыв с выбранной оценкой', async () => {
  await page.goto(home+'#cafe');
  await dialog().getByLabel('Комментарий').fill('Хороший чай');
  await button('Отправить отзыв').click();
  assert.equal(await dialog().getByRole('listitem').count(), 1);
  await button('4 из 5').click();
  await button('Отправить отзыв').click();
  assert.match(await dialog().getByRole('listitem').first().innerText(), /★★★★\s+Хороший чай/);
});

test('Репетитор добавляет занятие и отменяет отметку об оплате', async () => {
  await page.goto(home+'#tutor');
  await dialog().getByLabel('Имя ученика').fill('Кирилл');
  await dialog().getByLabel('День и время').fill('Ср 15:00');
  await button('Добавить занятие').click();
  const row = dialog().getByRole('listitem').filter({ hasText: 'Кирилл' });
  assert.match(await row.innerText(), /Ср 15:00/);
  await row.getByText('Не оплачено', { exact: true }).click();
  await row.getByText('Оплачено', { exact: true }).click();
  assert.match(await row.innerText(), /Не оплачено/);
});

import {expect, test} from '@playwright/test';

async function loadDraft(page, request, step, changes = {}) {
  const {fixtureDates} = await (await request.get('/api/meta')).json();
  const data = {
    spaceId: 2, date: fixtureDates.weekday, startHour: 15, hours: 2, people: 2, serviceIds: [],
    ...changes,
  };
  await page.addInitScript(draft => {
    const key = 'spacebook:draft:v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({version: 1, data: draft}));
  }, data);
  await page.goto(`/booking/${data.spaceId}/${step}`);
}

const undoButton = page => page.getByRole('button', {name: 'Отменить изменение'});
const redoButton = page => page.getByRole('button', {name: 'Повторить изменение'});

test('Отмена и повтор длительности и проектора обновляют цену, новое действие сбрасывает повтор', async ({page, request}) => {
  const sent = [];
  page.on('request', entry => {
    if (entry.method() === 'POST' && entry.url().endsWith('/api/bookings')) sent.push(entry);
  });
  await loadDraft(page, request, 2);
  const undo = undoButton(page);
  const redo = redoButton(page);
  const total = page.locator('#total');
  const hours = page.getByLabel('Продолжительность (ч)');
  const next = page.getByRole('button', {name: 'Продолжить'});
  const projector = page.getByRole('checkbox', {name: /Проектор/});

  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await expect(total).toHaveText(/2\s400/);
  await hours.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(total).toHaveText('Итого: —');
  await page.keyboard.type('4');
  await next.click();
  await projector.check();
  await expect(total).toHaveText(/4\s820/);

  await undo.click();
  await expect(projector).not.toBeChecked();
  await expect(total).toHaveText(/4\s320/);
  await undo.click();
  await expect(total).toHaveText(/2\s400/);
  await expect(undo).toBeDisabled();
  await page.reload();
  await expect(projector).not.toBeChecked();
  await expect(total).toHaveText(/2\s400/);

  await redo.click();
  await expect(total).toHaveText(/4\s320/);
  await redo.click();
  await expect(projector).toBeChecked();
  await expect(total).toHaveText(/4\s820/);
  await expect(redo).toBeDisabled();

  await next.click();
  const review = page.locator('#review');
  await expect(review).toContainText('15:00–19:00');
  await expect(review).toContainText('Проектор');
  await undo.click();
  await expect(review).not.toContainText('Проектор');
  await expect(review).toContainText(/4\s320/);
  await page.getByRole('button', {name: 'Назад', exact: true}).click();
  await page.getByRole('checkbox', {name: /Кофе-брейк/}).check();
  await expect(redo).toBeDisabled();
  await expect(projector).not.toBeChecked();
  await expect(total).toHaveText(/5\s120/);
  expect(sent).toHaveLength(0);
});

test('Для черновика доступны ровно пять последних изменений', async ({page, request}) => {
  await loadDraft(page, request, 2, {people: 1});
  const people = page.getByLabel('Количество участников');
  const undo = undoButton(page);
  const redo = redoButton(page);

  for (const value of ['2', '3', '4', '5', '6', '1']) {
    await people.fill(value);
    await people.press('Tab');
  }
  for (const value of ['6', '5', '4', '3', '2']) {
    await undo.click();
    await expect(people).toHaveValue(value);
  }
  await expect(undo).toBeDisabled();

  for (const value of ['3', '4', '5', '6', '1']) {
    await redo.click();
    await expect(people).toHaveValue(value);
  }
  await expect(redo).toBeDisabled();
});

test('Смена помещения восстанавливает URL, услуги и ограничения черновика', async ({page, request}) => {
  await loadDraft(page, request, 1, {serviceIds: ['projector']});
  const room = page.getByLabel('Выбранное помещение');
  const undo = undoButton(page);
  const redo = redoButton(page);
  const next = page.getByRole('button', {name: 'Продолжить'});
  const total = page.locator('#total');

  await room.selectOption('1');
  await expect(page).toHaveURL(/\/booking\/1\/1$/);
  await expect(total).toHaveText('Итого: —');
  await undo.click();
  await expect(page).toHaveURL(/\/booking\/2\/1$/);
  await expect(room).toHaveValue('2');
  await expect(total).toHaveText(/2\s900/);
  await next.click();
  await next.click();
  await expect(page.getByRole('checkbox', {name: /Проектор/})).toBeChecked();
  await redo.click();
  await expect(page).toHaveURL(/\/booking\/1\/2$/);
  const people = page.getByLabel('Количество участников');
  await expect(people).toHaveValue('2');
  await expect(people).toHaveAttribute('max', '1');
  await expect(total).toHaveText('Итого: —');
  await expect(redo).toBeDisabled();
});

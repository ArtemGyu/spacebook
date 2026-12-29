import {expect, test} from '@playwright/test';

async function openTimeStep(page) {
  await page.goto('/spaces/2');
  await page.getByRole('link', {name: 'Забронировать'}).click();
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page.getByRole('heading', {name: 'Дата и время'})).toBeVisible();
}

async function fillTime(page, date, startHour) {
  await page.getByLabel('Дата', {exact: true}).fill(date);
  await page.getByLabel('Начало (час)').fill(String(startHour));
  await page.getByLabel('Продолжительность (ч)').fill('2');
  await page.getByLabel('Количество участников').fill('2');
}

test('T05: данные и услуга восстанавливаются после обновления шага 3', async ({page, request}) => {
  const {fixtureDates} = await (await request.get('/api/meta')).json();
  await openTimeStep(page);
  await fillTime(page, fixtureDates.weekday, 9);
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await page.getByRole('checkbox', {name: /Проектор/}).check();

  await page.reload();
  await expect(page).toHaveURL(/\/booking\/2\/3$/);
  const heading = page.getByRole('heading', {name: 'Дополнительные услуги'});
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS('outline-style', 'none');
  await expect(page.getByRole('checkbox', {name: /Проектор/})).toBeChecked();
  await expect(page.locator('#total')).toHaveText(/2\s900/);
  await page.getByRole('button', {name: 'Назад', exact: true}).click();
  await expect(page.getByLabel('Дата', {exact: true})).toHaveValue(fixtureDates.weekday);
  await expect(page.getByLabel('Начало (час)')).toHaveValue('9');
  await expect(page.getByLabel('Продолжительность (ч)')).toHaveValue('2');
  await expect(page.getByLabel('Количество участников')).toHaveValue('2');
});

test('T07: позднее окончание и прошедшая дата блокируют переход', async ({page, request}) => {
  const {today} = await (await request.get('/api/meta')).json();
  await openTimeStep(page);
  await fillTime(page, today, 19);
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.getByText('Бронирование должно закончиться к 20:00.')).toBeVisible();
  await expect(page.getByLabel('Продолжительность (ч)')).toBeFocused();

  const yesterday = new Date(today + 'T12:00:00Z');
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  await page.getByLabel('Дата', {exact: true}).fill(yesterday.toISOString().slice(0, 10));
  await page.getByLabel('Начало (час)').fill('9');
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page).toHaveURL(/\/booking\/2\/2$/);
  await expect(page.getByText('Выберите сегодняшнюю или более позднюю дату.')).toBeVisible();
});

test('T10–T11: после реального 409 можно исправить время и получить 201', async ({page, request}) => {
  const {fixtureDates} = await (await request.get('/api/meta')).json();
  await openTimeStep(page);
  await fillTime(page, fixtureDates.weekday, 12);
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await page.getByRole('checkbox', {name: /Проектор/}).check();
  await page.getByRole('button', {name: 'Продолжить'}).click();

  const confirm = page.getByRole('button', {name: 'Подтвердить', exact: true});
  const post = response => response.url().endsWith('/api/bookings') && response.request().method() === 'POST';
  const [conflict] = await Promise.all([page.waitForResponse(post), confirm.click()]);
  expect(conflict.status()).toBe(409);
  await expect(page.getByRole('alert')).toHaveText('Помещение уже занято на выбранное время');
  await expect(page.getByLabel('Начало (час)')).toHaveValue('12');
  await expect(page.getByLabel('Количество участников')).toHaveValue('2');
  await expect(page.locator('#total')).toHaveText(/2\s900/);
  await expect(page.getByText(/Занято: 12:00–14:00/)).toBeVisible();

  await page.getByRole('button', {name: /^Выбрать \d/}).click();
  await page.getByRole('button', {name: 'Продолжить'}).click();
  await expect(page.getByRole('checkbox', {name: /Проектор/})).toBeChecked();
  await page.getByRole('button', {name: 'Продолжить'}).click();
  const [success] = await Promise.all([page.waitForResponse(post), confirm.click()]);
  expect(success.status()).toBe(201);
  expect(success.request().postDataJSON()).not.toHaveProperty('total');
  const created = await success.json();
  expect(created.total).toBe(2900);
  await expect(page).toHaveURL(new RegExp(`/confirmation/${created.id}$`));
  await expect(page.getByText(new RegExp(`Бронь № ${created.id} · 2\\s900`))).toBeVisible();
  await expect(page.getByRole('group', {name: 'История черновика'})).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('spacebook:draft:v1'))).toBeNull();
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Бронирование оформлено'})).toBeVisible();
  await page.getByRole('main').getByRole('link', {name: 'Мои бронирования'}).click();
  await expect(page.getByRole('link', {name: `Бронь № ${created.id}`})).toBeVisible();
});

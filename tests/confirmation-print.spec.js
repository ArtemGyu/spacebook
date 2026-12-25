import {expect, test} from '@playwright/test';

async function createBooking(request, spaceId, serviceIds) {
  const {fixtureDates} = await (await request.get('/api/meta')).json();
  const response = await request.post('/api/bookings', {
    data: {spaceId, date: fixtureDates.weekday, startHour: 15, hours: 2, people: 1, serviceIds},
  });
  expect(response.status()).toBe(201);
  return response.json();
}

test('Подтверждение открывает печать, а печатная форма показывает серверные данные', async ({page, request}) => {
  const booking = await createBooking(request, 2, ['projector', 'coffee']);
  await page.addInitScript(() => {
    window.printCalls = 0;
    window.print = () => { window.printCalls++; };
  });
  await page.goto(`/confirmation/${booking.id}`);

  const printButton = page.getByRole('button', {name: 'Печать подтверждения'});
  const printView = page.locator('.booking-print');
  const screenView = page.locator('#booking-result');
  const date = booking.date.split('-').reverse().join('.');
  expect(booking.total).toBe(3700);
  await expect(screenView).toContainText(/3\s700\s₽/);
  await expect(printView).toBeHidden();
  await page.reload();
  await printButton.press('Enter');
  expect(await page.evaluate(() => window.printCalls)).toBe(1);

  await page.emulateMedia({media: 'print'});
  await expect(printView.getByRole('heading', {name: 'Подтверждение бронирования'})).toBeVisible();
  await expect(printView.locator('dd')).toHaveText([
    String(booking.id), 'Переговорная «Север»', date, '15:00–17:00', '1',
    'Проектор, Кофе-брейк', /3\s700\s₽/,
  ]);
  await expect(screenView).toBeHidden();
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.locator('a:visible, button:visible, footer:visible')).toHaveCount(0);

  await page.emulateMedia({media: 'screen'});
  await expect(printView).toBeHidden();
  await expect(printButton).toBeVisible();
  await page.getByRole('main').getByRole('link', {name: 'Мои бронирования'}).click();
  await expect(page.getByRole('link', {name: `Бронь № ${booking.id}`})).toBeVisible();
  await expect(printButton).toHaveCount(0);
});

test('Бронь без услуг печатается, отсутствующая бронь не открывает печатную форму', async ({page, request}) => {
  const booking = await createBooking(request, 1, []);
  await page.goto(`/confirmation/${booking.id}`);
  await expect(page.getByRole('button', {name: 'Печать подтверждения'})).toBeVisible();
  await page.emulateMedia({media: 'print'});
  await expect(page.locator('.booking-print').getByText('Без дополнительных услуг')).toBeVisible();

  await page.goto('/confirmation/999999');
  await expect(page.getByRole('heading', {name: '404 — Страница не найдена'})).toBeVisible();
  await expect(page.locator('.booking-print, #print-booking')).toHaveCount(0);
});

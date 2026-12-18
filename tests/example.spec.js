import {expect, test} from '@playwright/test';

test('Стартовая страница доступна с клавиатуры без рамки вокруг содержимого', async ({page}) => {
  const main = page.getByRole('main');
  const catalog = page.getByRole('link', {name: 'Открыть каталог'});
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Найдите место для продуктивной работы'})).toBeVisible();
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS('outline-style', 'none');

  await page.reload();
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(catalog).toBeFocused();
  await expect(catalog).toHaveCSS('outline-style', 'solid');
  await expect(catalog).toHaveAttribute('href', '/spaces');
});

import { expect, test } from '@playwright/test';

import type { Locator, Page } from '@playwright/test';

const bun = { id: 'bun-1', name: 'Тестовая булка' };
const filling = { id: 'main-1', name: 'Тестовая начинка' };
const sauce = { id: 'sauce-1', name: 'Тестовый соус' };
const orderNumber = 12345;
const accessToken = 'Bearer test-access-token';
const refreshToken = 'test-refresh-token';

const constructor = (page: Page): Locator =>
  page.locator('section').filter({
    has: page.getByRole('button', { name: 'Оформить заказ' }),
  });

const modal = (page: Page): Locator => page.locator('#modals');

const addIngredient = async (page: Page, name: string): Promise<void> => {
  const card = page.getByRole('listitem').filter({
    has: page.getByRole('link', { name }),
  });

  await card.getByRole('button', { name: 'Добавить' }).click();
};

const expectEmptyConstructor = async (page: Page): Promise<void> => {
  const area = constructor(page);

  await expect(area.getByText('Выберите булки', { exact: true })).toHaveCount(2);
  await expect(area.getByText('Выберите начинку', { exact: true })).toBeVisible();
  await expect(area.getByText(`${bun.name} (верх)`, { exact: true })).toHaveCount(0);
  await expect(area.getByText(`${bun.name} (низ)`, { exact: true })).toHaveCount(0);
  await expect(area.getByText(filling.name, { exact: true })).toHaveCount(0);
  await expect(area.getByText(sauce.name, { exact: true })).toHaveCount(0);
};

const openConstructor = async (page: Page): Promise<void> => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Соберите бургер' })).toBeVisible();
  await expect(page.getByRole('link', { name: bun.name })).toBeVisible();
};

test.beforeEach(async ({ page }) => {
  await page.routeFromHAR('tests/hars/constructor.har', {
    url: '**/api/**',
    notFound: 'abort',
  });
});

test.describe('Добавление ингредиентов в конструктор', () => {
  test.beforeEach(async ({ page }) => {
    await openConstructor(page);
  });

  test('Добавляет булку в верхнюю и нижнюю части конструктора', async ({ page }) => {
    await expectEmptyConstructor(page);
    await addIngredient(page, bun.name);

    const area = constructor(page);
    await expect(area.getByText(`${bun.name} (верх)`, { exact: true })).toBeVisible();
    await expect(area.getByText(`${bun.name} (низ)`, { exact: true })).toBeVisible();
    await expect(area.getByText('Выберите булки', { exact: true })).toHaveCount(0);
  });

  test('Добавляет начинку и соус в конструктор', async ({ page }) => {
    await expectEmptyConstructor(page);
    await addIngredient(page, filling.name);
    await addIngredient(page, sauce.name);

    const area = constructor(page);
    await expect(area.getByText(filling.name, { exact: true })).toBeVisible();
    await expect(area.getByText(sauce.name, { exact: true })).toBeVisible();
    await expect(area.getByText('Выберите начинку', { exact: true })).toHaveCount(0);
  });
});

test.describe('Модальное окно ингредиента', () => {
  test.beforeEach(async ({ page }) => {
    await openConstructor(page);
  });

  test('Открывает детали выбранной булки и закрывает окно по крестику', async ({
    page,
  }) => {
    await page.getByRole('link', { name: bun.name }).click();

    const dialog = modal(page);
    await expect(
      dialog.getByRole('heading', { name: 'Детали ингредиента' })
    ).toBeVisible();
    await expect(
      dialog.getByRole('heading', { name: bun.name, exact: true })
    ).toBeVisible();
    await expect(dialog.getByText('Калории, ккал')).toBeVisible();
    await expect(dialog.getByText('150', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: filling.name })).toHaveCount(0);
    await expect(page).toHaveURL(`/ingredients/${bun.id}`);

    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await expect(dialog).toBeEmpty();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Соберите бургер' })).toBeVisible();
  });

  test('Показывает данные выбранной начинки и закрывает окно по оверлею', async ({
    page,
  }) => {
    await page.getByRole('link', { name: filling.name }).click();

    const dialog = modal(page);
    await expect(
      dialog.getByRole('heading', { name: filling.name, exact: true })
    ).toBeVisible();
    await expect(dialog.getByText('250', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: bun.name })).toHaveCount(0);
    await expect(page).toHaveURL(`/ingredients/${filling.id}`);

    await dialog.locator('[class*="modal-overlay__overlay"]').click({
      position: { x: 5, y: 5 },
    });
    await expect(dialog).toBeEmpty();
    await expect(page).toHaveURL('/');
  });
});

test.describe('Оформление заказа', () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    await context.addCookies([
      {
        name: 'accessToken',
        value: encodeURIComponent(accessToken),
        url: baseURL,
      },
    ]);
    await page.addInitScript((token) => {
      localStorage.setItem('refreshToken', token);
    }, refreshToken);

    await openConstructor(page);
    await expect(
      page.getByRole('link', { name: 'Тестовый пользователь' })
    ).toBeVisible();
  });

  test('Оформляет заказ, проверяет номер, очистку конструктора и закрытие окна', async ({
    page,
  }) => {
    await addIngredient(page, bun.name);
    await addIngredient(page, filling.name);
    await addIngredient(page, sauce.name);

    const area = constructor(page);
    await expect(area.getByText(`${bun.name} (верх)`, { exact: true })).toBeVisible();
    await expect(area.getByText(`${bun.name} (низ)`, { exact: true })).toBeVisible();
    await expect(area.getByText(filling.name, { exact: true })).toBeVisible();
    await expect(area.getByText(sauce.name, { exact: true })).toBeVisible();

    const orderResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/orders') && response.request().method() === 'POST'
    );
    const feedResponse = page.waitForResponse('**/api/orders/all');
    const historyResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/orders') && response.request().method() === 'GET'
    );

    await area.getByRole('button', { name: 'Оформить заказ' }).click();
    const [order, feed, history] = await Promise.all([
      orderResponse,
      feedResponse,
      historyResponse,
    ]);
    expect(order.ok()).toBe(true);
    expect(feed.ok()).toBe(true);
    expect(history.ok()).toBe(true);
    expect(order.request().headers().authorization).toBe(accessToken);
    expect(order.request().postDataJSON()).toEqual({
      ingredients: [bun.id, filling.id, sauce.id, bun.id],
    });

    const dialog = modal(page);
    await expect(
      dialog.getByRole('heading', { name: String(orderNumber) })
    ).toBeVisible();
    await expect(dialog.getByText('идентификатор заказа')).toBeVisible();
    await expectEmptyConstructor(page);

    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await expect(dialog).toBeEmpty();
    await expectEmptyConstructor(page);
  });
});

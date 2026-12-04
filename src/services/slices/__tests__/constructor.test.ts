import { describe, expect, it } from '@jest/globals';

import {
  addIngredient,
  constructorSlice,
  moveIngredient,
  removeIngredient,
} from '../constructor';
import { createOrder } from '../orders';

import type { TConstructorState, TIngredient } from '@utils-types';

const reducer = constructorSlice.reducer;
const initialState: TConstructorState = { bun: null, ingredients: [] };
const bun: TIngredient = {
  _id: 'bun-1',
  name: 'Тестовая булка',
  type: 'bun',
  proteins: 10,
  fat: 5,
  carbohydrates: 20,
  calories: 150,
  price: 100,
  image: 'bun.png',
  image_large: 'bun-large.png',
  image_mobile: 'bun-mobile.png',
};
const filling: TIngredient = {
  ...bun,
  _id: 'main-1',
  name: 'Тестовая начинка',
  type: 'main',
};
const sauce: TIngredient = {
  ...bun,
  _id: 'sauce-1',
  name: 'Тестовый соус',
  type: 'sauce',
};
const filledState: TConstructorState = {
  bun: { ...bun, id: 'constructor-bun' },
  ingredients: [
    { ...filling, id: 'constructor-main' },
    { ...sauce, id: 'constructor-sauce' },
  ],
};
const orderIngredients = [bun._id, filling._id, sauce._id, bun._id];
const requestId = 'order-request';

describe('burgerConstructor: редьюсер конструктора бургера', () => {
  it('возвращает начальное состояние при неизвестном экшене', () => {
    expect(reducer(undefined, { type: 'UNKNOWN' })).toEqual(initialState);
  });

  it('не изменяет заполненный конструктор при неизвестном экшене', () => {
    expect(reducer(filledState, { type: 'UNKNOWN' })).toBe(filledState);
  });

  describe('addIngredient', () => {
    it('добавляет булку в поле bun', () => {
      const action = addIngredient(bun);
      const result = reducer(initialState, action);

      expect(result).toEqual({ bun: action.payload, ingredients: [] });
      expect(result.bun).toMatchObject(bun);
      expect(result.bun?.id).toBeTruthy();
    });

    it('заменяет выбранную булку, сохраняя начинки', () => {
      const newBun = { ...bun, _id: 'bun-2', name: 'Другая булка' };
      const action = addIngredient(newBun);

      expect(reducer(filledState, action)).toEqual({
        bun: action.payload,
        ingredients: filledState.ingredients,
      });
    });

    it('добавляет начинку и соус в конец массива, не изменяя булку', () => {
      const fillingAction = addIngredient(filling);
      const sauceAction = addIngredient(sauce);
      const state = reducer(filledState, fillingAction);
      const result = reducer(state, sauceAction);

      expect(result).toEqual({
        bun: filledState.bun,
        ingredients: [
          ...filledState.ingredients,
          fillingAction.payload,
          sauceAction.payload,
        ],
      });
      expect(fillingAction.payload).toMatchObject(filling);
      expect(sauceAction.payload).toMatchObject(sauce);
    });

    it('присваивает разные id двум экземплярам одного ингредиента', () => {
      const firstAction = addIngredient(filling);
      const secondAction = addIngredient(filling);
      const state = reducer(initialState, firstAction);
      const result = reducer(state, secondAction);

      expect(result.ingredients).toEqual([firstAction.payload, secondAction.payload]);
      expect(result.ingredients[0].id).toBeTruthy();
      expect(result.ingredients[1].id).toBeTruthy();
      expect(result.ingredients[0].id).not.toBe(result.ingredients[1].id);
      expect(result.ingredients[0]._id).toBe(result.ingredients[1]._id);
    });
  });

  describe('removeIngredient', () => {
    it('удаляет только выбранный экземпляр ингредиента по его id', () => {
      const duplicate = { ...filling, id: 'duplicate-main' };
      const state = {
        ...filledState,
        ingredients: [...filledState.ingredients, duplicate],
      };
      const result = reducer(state, removeIngredient('constructor-main'));

      expect(result).toEqual({
        bun: filledState.bun,
        ingredients: [filledState.ingredients[1], duplicate],
      });
    });

    it('не удаляет ингредиенты при неизвестном id', () => {
      expect(reducer(filledState, removeIngredient('missing-id'))).toEqual(filledState);
    });
  });

  describe('moveIngredient', () => {
    it.each([
      { from: 0, to: 1 },
      { from: 1, to: 0 },
    ])('перемещает ингредиент с позиции $from на позицию $to', ({ from, to }) => {
      const result = reducer(filledState, moveIngredient({ from, to }));

      expect(result).toEqual({
        bun: filledState.bun,
        ingredients: [filledState.ingredients[1], filledState.ingredients[0]],
      });
    });

    it.each([
      { from: -1, to: 0 },
      { from: 0, to: -1 },
      { from: 2, to: 0 },
      { from: 0, to: 2 },
      { from: 0, to: 0 },
    ])('сохраняет порядок при перемещении с $from на $to', ({ from, to }) => {
      expect(reducer(filledState, moveIngredient({ from, to }))).toEqual(filledState);
    });
  });

  describe('createOrder', () => {
    it('при pending сохраняет содержимое конструктора', () => {
      const action = createOrder.pending(requestId, orderIngredients);

      expect(reducer(filledState, action)).toBe(filledState);
    });

    it('при fulfilled очищает булку и все начинки', () => {
      const name = 'Тестовый бургер';
      const action = createOrder.fulfilled(
        {
          success: true,
          name,
          order: {
            _id: 'order-1',
            name,
            number: 12345,
            status: 'done',
            ingredients: orderIngredients,
            createdAt: '2026-01-01T12:00:00.000Z',
            updatedAt: '2026-01-01T12:00:00.000Z',
          },
        },
        requestId,
        orderIngredients
      );

      expect(reducer(filledState, action)).toEqual(initialState);
    });

    it('при rejected сохраняет содержимое конструктора для повторного заказа', () => {
      const action = createOrder.rejected(
        new Error('Ошибка оформления заказа'),
        requestId,
        orderIngredients
      );

      expect(reducer(filledState, action)).toBe(filledState);
    });
  });
});

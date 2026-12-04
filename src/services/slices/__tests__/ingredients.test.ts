import { describe, expect, it } from '@jest/globals';

import { fetchIngredients, ingredientsSlice } from '../ingredients';

import type { TIngredient } from '@utils-types';

const reducer = ingredientsSlice.reducer;
const initialState = { items: [], isLoading: true, error: null };
const requestId = 'ingredients-request';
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

describe('ingredientsSlice: редьюсер ингредиентов', () => {
  it('возвращает начальное состояние при неизвестном экшене', () => {
    expect(reducer(undefined, { type: 'UNKNOWN' })).toEqual(initialState);
  });

  it('не изменяет существующее состояние при неизвестном экшене', () => {
    const state = { items: [bun], isLoading: false, error: null };

    expect(reducer(state, { type: 'UNKNOWN' })).toBe(state);
  });

  it('при pending начинает загрузку и сбрасывает предыдущую ошибку', () => {
    const state = {
      items: [bun],
      isLoading: false,
      error: { message: 'Предыдущая ошибка' },
    };
    const action = fetchIngredients.pending(requestId, undefined);

    expect(reducer(state, action)).toEqual({
      items: [bun],
      isLoading: true,
      error: null,
    });
  });

  it('при fulfilled сохраняет полученные ингредиенты и завершает загрузку', () => {
    const state = { ...initialState, items: [bun] };
    const action = fetchIngredients.fulfilled([bun, filling], requestId, undefined);

    expect(reducer(state, action)).toEqual({
      items: [bun, filling],
      isLoading: false,
      error: null,
    });
  });

  it('при rejected сохраняет ошибку и завершает загрузку, не удаляя ингредиенты', () => {
    const state = { ...initialState, items: [bun] };
    const action = fetchIngredients.rejected(
      new Error('Ошибка загрузки ингредиентов'),
      requestId,
      undefined
    );
    const result = reducer(state, action);

    expect(result).toEqual({
      items: [bun],
      isLoading: false,
      error: action.error,
    });
    expect(result.error?.message).toBe('Ошибка загрузки ингредиентов');
  });
});

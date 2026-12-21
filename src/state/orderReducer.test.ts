import { describe, expect, it } from 'vitest'
import { initialState, orderReducer } from '@/state/orderReducer'
import type { AppState, CartItem } from '@/types'

const baseItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  uid: 'item-1',
  productId: 'p3',
  name: '琥珀嫩牛肉',
  price: 42,
  quantity: 1,
  image: 'beef.jpg',
  spec: '整份 · 原味',
  orderedBy: '姚乾',
  ...overrides,
})

const stateWith = (cart: CartItem[]): AppState => ({ ...initialState, cart })

describe('ADD_CART 备注合并', () => {
  it('同菜品、同规格、同备注、同下单人合并数量', () => {
    const item = baseItem({ remark: { flavor: 'menu.option.original' } })
    const state = orderReducer(stateWith([item]), { type: 'ADD_CART', item: baseItem({ uid: 'item-2', remark: { flavor: 'menu.option.original' } }) })
    expect(state.cart).toHaveLength(1)
    expect(state.cart[0].quantity).toBe(2)
  })

  it('无备注与空备注对象等价合并', () => {
    const state = orderReducer(stateWith([baseItem()]), { type: 'ADD_CART', item: baseItem({ uid: 'item-2', remark: {} }) })
    expect(state.cart).toHaveLength(1)
    expect(state.cart[0].quantity).toBe(2)
  })

  it('备注不同则分行', () => {
    const state = orderReducer(
      stateWith([baseItem({ remark: { flavor: 'menu.option.original' } })]),
      { type: 'ADD_CART', item: baseItem({ uid: 'item-2', remark: { flavor: 'menu.option.spicy_marinate' } }) },
    )
    expect(state.cart).toHaveLength(2)
    expect(state.cart.map((item) => item.remark)).toEqual([
      { flavor: 'menu.option.original' },
      { flavor: 'menu.option.spicy_marinate' },
    ])
  })

  it('备注相同但下单人不同则分行', () => {
    const state = orderReducer(
      stateWith([baseItem({ remark: { spicy: 'menu.option.mild' } })]),
      { type: 'ADD_CART', item: baseItem({ uid: 'item-2', orderedBy: '林溪', remark: { spicy: 'menu.option.mild' } }) },
    )
    expect(state.cart).toHaveLength(2)
  })
})

describe('SUBMIT_ORDER 备注继承', () => {
  it('购物车备注原样复制到订单项', () => {
    const remark = { portion: 'menu.option.half', spicy: 'menu.option.mild' }
    const state = orderReducer(stateWith([baseItem({ remark })]), { type: 'SUBMIT_ORDER' })
    expect(state.cart).toHaveLength(0)
    expect(state.orderItems).toHaveLength(1)
    expect(state.orderItems[0].remark).toEqual(remark)
    expect(state.orderItems[0].stage).toBe('submitted')
  })
})

import { describe, expect, it } from 'vitest'
import { initialState, orderReducer } from '@/state/orderReducer'
import type { AppState, CartItem, OrderItem } from '@/types'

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

const orderItem = (overrides: Partial<OrderItem> = {}): OrderItem => ({ ...baseItem(), stage: 'submitted', ...overrides })
const stateWithOrder = (items: OrderItem[]): AppState => ({ ...initialState, orderItems: items })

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

describe('REQ-001 退菜申请 REQUEST_CANCEL', () => {
  it('未申请 → 申请中', () => {
    const state = orderReducer(stateWithOrder([orderItem()]), { type: 'REQUEST_CANCEL', uid: 'item-1' })
    expect(state.orderItems[0].cancelState).toBe('requested')
  })

  it('rejected → 重新申请回到 requested', () => {
    const state = orderReducer(stateWithOrder([orderItem({ cancelState: 'rejected' })]), { type: 'REQUEST_CANCEL', uid: 'item-1' })
    expect(state.orderItems[0].cancelState).toBe('requested')
  })

  it('已申请中重复点击为幂等 no-op', () => {
    const before = stateWithOrder([orderItem({ cancelState: 'requested' })])
    const after = orderReducer(before, { type: 'REQUEST_CANCEL', uid: 'item-1' })
    expect(after).toBe(before)
  })

  it('已通过后不可再次申请', () => {
    const before = stateWithOrder([orderItem({ cancelState: 'approved' })])
    const after = orderReducer(before, { type: 'REQUEST_CANCEL', uid: 'item-1' })
    expect(after).toBe(before)
  })

  it('已上菜菜品不可发起退菜', () => {
    const before = stateWithOrder([orderItem({ stage: 'served' })])
    const after = orderReducer(before, { type: 'REQUEST_CANCEL', uid: 'item-1' })
    expect(after).toBe(before)
    expect(after.orderItems[0].cancelState).toBeUndefined()
  })

  it('uid 不存在时 state 不变', () => {
    const before = stateWithOrder([orderItem()])
    expect(orderReducer(before, { type: 'REQUEST_CANCEL', uid: 'missing' })).toBe(before)
  })
})

describe('REQ-001/002 退菜审批 APPROVE_CANCEL / REJECT_CANCEL', () => {
  it('通过：requested → approved，且只改目标项', () => {
    const state = orderReducer(
      stateWithOrder([orderItem({ cancelState: 'requested' }), orderItem({ uid: 'item-2', cancelState: 'requested' })]),
      { type: 'APPROVE_CANCEL', uid: 'item-1' },
    )
    expect(state.orderItems.map((item) => item.cancelState)).toEqual(['approved', 'requested'])
  })

  it('通过：非 requested 与 uid 不存在均为 no-op', () => {
    const before = stateWithOrder([orderItem({ cancelState: 'rejected' })])
    expect(orderReducer(before, { type: 'APPROVE_CANCEL', uid: 'item-1' })).toBe(before)
    expect(orderReducer(before, { type: 'APPROVE_CANCEL', uid: 'missing' })).toBe(before)
  })

  it('驳回：requested → rejected', () => {
    const state = orderReducer(stateWithOrder([orderItem({ cancelState: 'requested' })]), { type: 'REJECT_CANCEL', uid: 'item-1' })
    expect(state.orderItems[0].cancelState).toBe('rejected')
  })

  it('驳回：非 requested 为 no-op', () => {
    const before = stateWithOrder([orderItem({ cancelState: 'approved' })])
    expect(orderReducer(before, { type: 'REJECT_CANCEL', uid: 'item-1' })).toBe(before)
  })

  it('申请中遇整体切到已上菜仍可审批', () => {
    const requested = orderReducer(stateWithOrder([orderItem()]), { type: 'REQUEST_CANCEL', uid: 'item-1' })
    const served = orderReducer(requested, { type: 'SET_STAGE', stage: 'served' })
    expect(served.orderItems[0].cancelState).toBe('requested')
    const approved = orderReducer(served, { type: 'APPROVE_CANCEL', uid: 'item-1' })
    expect(approved.orderItems[0].cancelState).toBe('approved')
  })
})

describe('RESET 清空退菜态', () => {
  it('重置后 orderItems 为空', () => {
    const state = orderReducer(stateWithOrder([orderItem({ cancelState: 'requested' })]), { type: 'RESET' })
    expect(state.orderItems).toHaveLength(0)
  })
})

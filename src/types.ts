export type OrderStage = 'submitted' | 'accepted' | 'cooking' | 'served'
export type ViewName = 'home' | 'welcome' | 'menu' | 'order' | 'checkout'

export interface Product {
  id: string
  name: string
  description: string
  category: string
  price: number
  image: string
  badge?: string
  orderedCount?: number
  options?: {
    portion?: string[]
    flavor?: string[]
    spicy?: string[]
  }
}

export type RemarkDimension = 'portion' | 'flavor' | 'spicy'

/**
 * 菜品备注。key 固定为维度名，value 固定为 Product.options[dimension] 中的
 * i18n key（例如 menu.option.half），禁止写入顾客自由文本或本地化字符串。
 */
export type DishRemark = Partial<Record<RemarkDimension, string>>

export interface CartItem {
  uid: string
  productId: string
  name: string
  price: number
  quantity: number
  image: string
  spec: string
  orderedBy: string
  /** 选填。undefined 或空对象都表示未选择任何备注。 */
  remark?: DishRemark
}

/** 退菜审批三态：申请中 / 已通过 / 已驳回。undefined 表示未申请。 */
export type CancelState = 'requested' | 'approved' | 'rejected'

export interface OrderItem extends CartItem {
  stage: OrderStage
  cancelState?: CancelState
}

export interface ServiceRequest {
  id: string
  type: string
  createdAt: string
  status: 'waiting' | 'responded'
}

export interface AppState {
  view: ViewName
  table: string | null
  diners: string[]
  cart: CartItem[]
  orderItems: OrderItem[]
  orderStage: OrderStage
  soldOut: string[]
  services: ServiceRequest[]
  paid: boolean
  lastMessage: string
}

export type AppAction =
  | { type: 'BIND_TABLE'; table: string }
  | { type: 'SET_VIEW'; view: ViewName }
  | { type: 'ADD_CART'; item: CartItem }
  | { type: 'CHANGE_QTY'; uid: string; delta: number }
  | { type: 'SUBMIT_ORDER' }
  | { type: 'SET_STAGE'; stage: OrderStage }
  | { type: 'TOGGLE_SOLD_OUT'; productId: string }
  | { type: 'CALL_SERVICE'; service: string }
  | { type: 'RESPOND_SERVICES' }
  | { type: 'REQUEST_CANCEL'; uid: string }
  | { type: 'APPROVE_CANCEL'; uid: string }
  | { type: 'REJECT_CANCEL'; uid: string }
  | { type: 'PAY' }
  | { type: 'RESET' }
  | { type: 'SET_MESSAGE'; message: string }

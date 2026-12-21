import type { DishRemark, RemarkDimension } from '@/types'

/** 备注维度的固定顺序，合并签名与展示均依赖该顺序。 */
export const REMARK_DIMENSIONS: readonly RemarkDimension[] = ['portion', 'flavor', 'spicy']

type Translate = (key: string, options?: Record<string, unknown>) => string

/**
 * 切换某个维度的预设备注选项：
 * - 当前维度未选或选了其他值 → 写入该 option；
 * - 当前维度已选同一 option → 删除该维度（取消）。
 * option 只能是 Product.options 中的 i18n key，不接受自由文本。
 */
export function toggleRemark(current: DishRemark, dimension: RemarkDimension, option: string): DishRemark {
  const next: DishRemark = { ...current }
  if (next[dimension] === option) {
    delete next[dimension]
  } else {
    next[dimension] = option
  }
  return next
}

/** 按固定维度顺序生成备注签名；undefined 与空对象签名相同。 */
export function remarkSignature(remark?: DishRemark): string {
  return REMARK_DIMENSIONS.map((dimension) => remark?.[dimension] ?? '').join('|')
}

/** 判断两个备注是否等价，用于购物车合并。 */
export function sameRemark(a?: DishRemark, b?: DishRemark): boolean {
  return remarkSignature(a) === remarkSignature(b)
}

/** 按当前语言格式化备注；空备注返回空串，调用方据此决定是否渲染备注行。 */
export function formatRemark(remark: DishRemark | undefined, t: Translate): string {
  if (!remark) return ''
  const parts = REMARK_DIMENSIONS.flatMap((dimension) => {
    const option = remark[dimension]
    return option ? [`${t(`remark.dimension.${dimension}`)} ${t(option)}`] : []
  })
  return parts.length ? t('remark.display', { value: parts.join(' · ') }) : ''
}

import { describe, expect, it, afterEach } from 'vitest'
import i18next from '@/i18n'
import { REMARK_DIMENSIONS, formatRemark, remarkSignature, sameRemark, toggleRemark } from '@/lib/remark'

const t = (key: string, options?: Record<string, unknown>) => i18next.t(key, options) as string

afterEach(async () => {
  await i18next.changeLanguage('zh')
})

describe('toggleRemark', () => {
  it('写入单个维度并保留其他维度', () => {
    const first = toggleRemark({}, 'flavor', 'menu.option.original')
    expect(first).toEqual({ flavor: 'menu.option.original' })
    const second = toggleRemark(first, 'spicy', 'menu.option.mild')
    expect(second).toEqual({ flavor: 'menu.option.original', spicy: 'menu.option.mild' })
  })

  it('同维度换选覆盖旧值，每类最多保留一项', () => {
    const next = toggleRemark({ flavor: 'menu.option.original' }, 'flavor', 'menu.option.spicy_marinate')
    expect(next).toEqual({ flavor: 'menu.option.spicy_marinate' })
  })

  it('再次点击已选项取消该维度', () => {
    const next = toggleRemark({ flavor: 'menu.option.original', spicy: 'menu.option.mild' }, 'flavor', 'menu.option.original')
    expect(next).toEqual({ spicy: 'menu.option.mild' })
  })

  it('不修改传入对象', () => {
    const current = { flavor: 'menu.option.original' }
    toggleRemark(current, 'spicy', 'menu.option.mild')
    expect(current).toEqual({ flavor: 'menu.option.original' })
  })
})

describe('sameRemark', () => {
  it('undefined 与空对象视为同一备注', () => {
    expect(sameRemark(undefined, {})).toBe(true)
    expect(sameRemark({}, undefined)).toBe(true)
  })

  it('维度顺序不影响签名', () => {
    expect(remarkSignature({ spicy: 'menu.option.mild', portion: 'menu.option.full' }))
      .toBe(remarkSignature({ portion: 'menu.option.full', spicy: 'menu.option.mild' }))
    expect(sameRemark({ portion: 'menu.option.full', spicy: 'menu.option.mild' }, { spicy: 'menu.option.mild', portion: 'menu.option.full' })).toBe(true)
  })

  it('不同备注不相等', () => {
    expect(sameRemark({ spicy: 'menu.option.mild' }, { spicy: 'menu.option.medium' })).toBe(false)
    expect(sameRemark({}, { flavor: 'menu.option.original' })).toBe(false)
  })

  it('维度顺序固定为份量、口味、辣度', () => {
    expect(REMARK_DIMENSIONS).toEqual(['portion', 'flavor', 'spicy'])
  })
})

describe('formatRemark', () => {
  it('空备注返回空串，不渲染备注行', () => {
    expect(formatRemark(undefined, t)).toBe('')
    expect(formatRemark({}, t)).toBe('')
  })

  it('中文按份量、口味、辣度顺序展示已选维度', () => {
    expect(formatRemark({ spicy: 'menu.option.mild', flavor: 'menu.option.original', portion: 'menu.option.half' }, t))
      .toBe('备注：份量 半份 · 口味 原味 · 辣度 微辣')
  })

  it('仅展示已选维度，不补默认值', () => {
    expect(formatRemark({ flavor: 'menu.option.tomato_beef' }, t)).toBe('备注：口味 番茄 + 牛油')
  })

  it('切换英文后备注展示随语言变化', async () => {
    await i18next.changeLanguage('en')
    expect(formatRemark({ portion: 'menu.option.half', flavor: 'menu.option.original' }, t))
      .toBe('Remarks: Portion Half Portion · Flavor Original')
  })
})

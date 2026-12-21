import { test, expect, type Locator, type Page } from '@playwright/test'

/** 从首页绑定 A08 桌台并进入点餐视图。 */
async function enterMenu(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /A08/ }).first().click()
  await page.getByRole('button', { name: /进入点餐|Start Ordering|Enter/ }).click()
}

/** 在当前点餐页进入指定分类并打开目标菜品规格弹窗（不刷新页面，保留内存购物车）。 */
async function openDishOnMenu(page: Page, category: string, name: string) {
  await page.getByRole('button', { name: category }).click()
  await page.locator('article').filter({ hasText: name }).locator('button').last().click()
  return page.getByRole('dialog')
}

/** 从首页进入点餐页并打开目标菜品规格弹窗。 */
async function openDish(page: Page, category: string, name: string) {
  await enterMenu(page)
  return openDishOnMenu(page, category, name)
}

const remarkGroup = (dialog: Locator, dimension: string) =>
  dialog.getByRole('group', { name: `菜品备注 · ${dimension}` })

test.describe('菜品备注 - 预设选项', () => {
  test('REQ-001: p1 仅展示已配置的口味与辣度备注分组', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    await expect(dialog.getByText(/菜品备注.*选填/)).toBeVisible()
    await expect(remarkGroup(dialog, '口味')).toBeVisible()
    await expect(remarkGroup(dialog, '辣度')).toBeVisible()
    await expect(remarkGroup(dialog, '份量')).toHaveCount(0)
  })

  test('REQ-001: p3 仅展示已配置的份量与口味备注分组', async ({ page }) => {
    const dialog = await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await expect(remarkGroup(dialog, '份量')).toBeVisible()
    await expect(remarkGroup(dialog, '口味')).toBeVisible()
    await expect(remarkGroup(dialog, '辣度')).toHaveCount(0)
  })

  test('REQ-003: 备注区不存在自由文本输入或自定义入口', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    await expect(dialog.locator('input, textarea')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: /自定义|其他/ })).toHaveCount(0)
    await expect(dialog.getByText(/菜品备注.*选填/)).toBeVisible()
  })

  test('REQ-002: 默认不预选，同类互斥、跨类多选且可取消', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    const flavorGroup = remarkGroup(dialog, '口味')
    const spicyGroup = remarkGroup(dialog, '辣度')
    for (const button of await flavorGroup.getByRole('button').all()) {
      await expect(button).toHaveAttribute('aria-pressed', 'false')
    }
    for (const button of await spicyGroup.getByRole('button').all()) {
      await expect(button).toHaveAttribute('aria-pressed', 'false')
    }

    await flavorGroup.getByRole('button', { name: '番茄 + 牛油' }).click()
    await expect(flavorGroup.getByRole('button', { name: '番茄 + 牛油' })).toHaveAttribute('aria-pressed', 'true')
    await flavorGroup.getByRole('button', { name: '菌汤 + 牛油' }).click()
    await expect(flavorGroup.getByRole('button', { name: '番茄 + 牛油' })).toHaveAttribute('aria-pressed', 'false')
    await expect(flavorGroup.getByRole('button', { name: '菌汤 + 牛油' })).toHaveAttribute('aria-pressed', 'true')

    await spicyGroup.getByRole('button', { name: '微辣' }).click()
    await expect(flavorGroup.getByRole('button', { name: '菌汤 + 牛油' })).toHaveAttribute('aria-pressed', 'true')
    await expect(spicyGroup.getByRole('button', { name: '微辣' })).toHaveAttribute('aria-pressed', 'true')

    await flavorGroup.getByRole('button', { name: '菌汤 + 牛油' }).click()
    await expect(flavorGroup.getByRole('button', { name: '菌汤 + 牛油' })).toHaveAttribute('aria-pressed', 'false')
    await expect(spicyGroup.getByRole('button', { name: '微辣' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('REQ-004: 备注份量不参与计价，规格半份仍按 0.58 倍', async ({ page }) => {
    const dialog = await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await dialog.getByRole('group', { name: '选择份量' }).getByRole('button', { name: '半份' }).click()
    await remarkGroup(dialog, '份量').getByRole('button', { name: '整份' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    await expect(page.getByText('¥24.00').first()).toBeVisible()
    await expect(page.getByText('半份 · 原味').first()).toBeVisible()
    await expect(page.getByText('备注：份量 整份').first()).toBeVisible()
  })

  test('REQ-005: 备注随菜品进入购物车并展示', async ({ page }) => {
    const dialog = await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await remarkGroup(dialog, '份量').getByRole('button', { name: '半份' }).click()
    await remarkGroup(dialog, '口味').getByRole('button', { name: '香辣腌制' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    await expect(page.getByText('本桌购物车').first()).toBeVisible()
    await expect(page.getByText('备注：份量 半份 · 口味 香辣腌制').first()).toBeVisible()
  })

  test('REQ-005: 未选择备注可正常加购，购物车与订单详情不展示备注行', async ({ page }) => {
    await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    await expect(page.getByText('本桌购物车').first()).toBeVisible()
    await expect(page.getByText(/^备注：/)).toHaveCount(0)

    await page.getByRole('button', { name: '确认并提交订单' }).click()
    await expect(page.getByRole('heading', { name: '这一锅，正在抵达' })).toBeVisible()
    await expect(page.getByText(/^备注：/)).toHaveCount(0)
  })

  test('REQ-005: 提交订单后订单详情继续展示备注', async ({ page }) => {
    const dialog = await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await remarkGroup(dialog, '口味').getByRole('button', { name: '香辣腌制' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()
    await page.getByRole('button', { name: '确认并提交订单' }).click()

    await expect(page.getByRole('heading', { name: '这一锅，正在抵达' })).toBeVisible()
    await expect(page.getByText('备注：口味 香辣腌制').first()).toBeVisible()
  })

  test('REQ-006: 同备注连续加购合并数量', async ({ page }) => {
    for (let index = 0; index < 2; index += 1) {
      const dialog = index === 0
        ? await openDish(page, '牛羊肉', '琥珀嫩牛肉')
        : await openDishOnMenu(page, '牛羊肉', '琥珀嫩牛肉')
      await remarkGroup(dialog, '口味').getByRole('button', { name: '原味' }).click()
      await page.getByRole('button', { name: '加入本桌购物车' }).click()
    }
    await expect(page.getByText('共 2 份菜品')).toBeVisible()
    await expect(page.getByText('备注：口味 原味')).toHaveCount(1)
  })

  test('REQ-006: 不同备注同菜品分行展示', async ({ page }) => {
    const first = await openDish(page, '牛羊肉', '琥珀嫩牛肉')
    await remarkGroup(first, '口味').getByRole('button', { name: '原味' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    const second = await openDishOnMenu(page, '牛羊肉', '琥珀嫩牛肉')
    await remarkGroup(second, '口味').getByRole('button', { name: '香辣腌制' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    await expect(page.getByText('共 2 份菜品')).toBeVisible()
    await expect(page.getByText('备注：口味 原味')).toBeVisible()
    await expect(page.getByText('备注：口味 香辣腌制')).toBeVisible()
  })

  test('REQ-007: 备注超级辣确认后写入备注', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    const superBtn = remarkGroup(dialog, '辣度').getByRole('button', { name: '超级辣' })
    await superBtn.click()
    await expect(page.getByText('风险提示')).toBeVisible()
    await page.getByRole('button', { name: '我已了解，继续下单' }).click()
    await expect(page.getByText('风险提示')).not.toBeVisible()
    await expect(superBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByRole('group', { name: '选择辣度' }).getByRole('button', { name: '超级辣' })).not.toHaveClass(/border-chili-500/)
  })

  test('REQ-007: 备注超级辣取消后不写入，保留原备注辣度', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    const spicyGroup = remarkGroup(dialog, '辣度')
    await spicyGroup.getByRole('button', { name: '微辣' }).click()
    await spicyGroup.getByRole('button', { name: '超级辣' }).click()
    await expect(page.getByText('风险提示')).toBeVisible()
    await page.getByRole('button', { name: '重新选择' }).click()
    await expect(page.getByText('风险提示')).not.toBeVisible()
    await expect(spicyGroup.getByRole('button', { name: '微辣' })).toHaveAttribute('aria-pressed', 'true')
    await expect(spicyGroup.getByRole('button', { name: '超级辣' })).toHaveAttribute('aria-pressed', 'false')
  })

  test('REQ-008: 切换英文后备注标签与展示随语言变化且选择不丢失', async ({ page }) => {
    const dialog = await openDish(page, '锅底', '鎏金番茄鸳鸯锅')
    await remarkGroup(dialog, '口味').getByRole('button', { name: '番茄 + 牛油' }).click()
    await page.getByRole('button', { name: '加入本桌购物车' }).click()

    // 已加入购物车的备注保存 i18n key，切换语言后按当前语言重新渲染。
    await page.getByRole('button', { name: '切换语言' }).click()
    await expect(page.getByText('Remarks: Flavor Tomato + Beef Tallow').first()).toBeVisible()

    // 英文态下重新打开弹窗，备注区标题与分组也应为英文。
    const englishDialog = await openDish(page, 'Broth', 'Golden Tomato Dual-Flavor Pot')
    await expect(englishDialog.getByText(/Dish Remarks.*Optional/)).toBeVisible()
    await expect(englishDialog.getByRole('group', { name: 'Dish Remarks · Flavor' })).toBeVisible()
  })
})

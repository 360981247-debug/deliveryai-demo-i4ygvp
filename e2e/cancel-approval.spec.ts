import { test, expect, type Page } from '@playwright/test'

/** 从首页绑定 A08 桌台并进入点餐视图。 */
async function enterMenu(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /A08/ }).first().click()
  await page.getByRole('button', { name: /进入点餐|Start Ordering|Enter/ }).click()
}

/** 在当前点餐页进入分类、打开菜品规格弹窗并加入购物车。 */
async function addDish(page: Page, category: string, name: string) {
  await page.getByRole('button', { name: category }).click()
  await page.locator('article').filter({ hasText: name }).locator('button').last().click()
  await page.getByRole('button', { name: '加入本桌购物车' }).click()
}

async function submitOrder(page: Page) {
  await page.getByRole('button', { name: '确认并提交订单' }).click()
  await expect(page.getByRole('heading', { name: '这一锅，正在抵达' })).toBeVisible()
}

async function openConsole(page: Page) {
  await page.getByRole('button', { name: '演示控制台' }).first().click()
  await expect(consoleDialog(page).getByRole('heading', { name: '演示控制台' })).toBeVisible()
}

async function closeConsole(page: Page) {
  await page.getByRole('button', { name: '完成设置' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

const consoleDialog = (page: Page) => page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: '演示控制台' }) })

/** 演示控制台内的整宽 section（按标题定位，避免依赖 DOM 顺序）。 */
const consoleSection = (page: Page, title: string) =>
  consoleDialog(page).locator('section').filter({ has: page.getByRole('heading', { name: title }) })

/** 订单页中某个菜品的行容器（菜名图片的父节点）。 */
const orderRow = (page: Page, dish: string) => page.getByAltText(dish).locator('..')

const orderTotal = (page: Page) => page.getByText('菜品合计').locator('..')

const pendingRow = (page: Page, dish: string) => consoleDialog(page).getByRole('listitem').filter({ hasText: dish })

const approvedName = (page: Page, dish: string) => page.locator('span.line-through').filter({ hasText: dish })

async function requestCancel(page: Page, dish: string) {
  await orderRow(page, dish).getByRole('button', { name: '退菜 / 取消' }).click()
}

async function setServedInConsole(page: Page) {
  await consoleDialog(page).getByRole('button', { name: '已上菜', exact: true }).click()
}

test.describe('退菜审批闭环', () => {
  test('REQ-001/002/003 主流程-通过: 审批后划线标记已退菜且不计入合计', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)
    await requestCancel(page, '琥珀嫩牛肉')
    await expect(page.getByText('退菜申请审核中')).toBeVisible()

    await openConsole(page)
    await expect(consoleDialog(page).getByRole('heading', { name: '退菜审批' })).toBeVisible()
    await expect(consoleDialog(page).getByText('1 个待审批')).toBeVisible()
    const row = pendingRow(page, '琥珀嫩牛肉')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('× 1')
    await expect(row).toContainText('姚乾 点了')
    await expect(row).toContainText('整份 · 原味')

    await row.getByRole('button', { name: '通过' }).click()
    await expect(row).toHaveCount(0)
    await expect(consoleDialog(page).getByRole('heading', { name: '退菜审批' })).toHaveCount(0)
    await closeConsole(page)

    await expect(page.getByText('已通过「琥珀嫩牛肉」的退菜申请')).toBeVisible()
    await expect(page.getByText('已退菜')).toBeVisible()
    await expect(approvedName(page, '琥珀嫩牛肉')).toBeVisible()
    await expect(page.getByText('退菜申请审核中')).toHaveCount(0)
    await expect(orderTotal(page).getByText('¥0.00')).toBeVisible()
  })

  test('REQ-002/003 主流程-驳回: 退菜按钮恢复可点击且菜品正常计费', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)
    await requestCancel(page, '琥珀嫩牛肉')

    await openConsole(page)
    await pendingRow(page, '琥珀嫩牛肉').getByRole('button', { name: '驳回' }).click()
    await expect(consoleDialog(page).getByRole('heading', { name: '退菜审批' })).toHaveCount(0)
    await closeConsole(page)

    await expect(page.getByText('已驳回「琥珀嫩牛肉」的退菜申请')).toBeVisible()
    await expect(page.getByText('退菜申请审核中')).toHaveCount(0)
    await expect(page.getByText('已退菜')).toHaveCount(0)
    await expect(approvedName(page, '琥珀嫩牛肉')).toHaveCount(0)
    await expect(orderRow(page, '琥珀嫩牛肉').getByRole('button', { name: '退菜 / 取消' })).toBeVisible()
    await expect(orderTotal(page).getByText('¥42.00')).toBeVisible()
  })

  test('REQ-004 驳回后顾客可重新申请并再次进入审批流程', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)

    await requestCancel(page, '琥珀嫩牛肉')
    await openConsole(page)
    await pendingRow(page, '琥珀嫩牛肉').getByRole('button', { name: '驳回' }).click()
    await closeConsole(page)

    await requestCancel(page, '琥珀嫩牛肉')
    await expect(page.getByText('退菜申请审核中')).toBeVisible()

    await openConsole(page)
    await expect(consoleDialog(page).getByText('1 个待审批')).toBeVisible()
    const row = pendingRow(page, '琥珀嫩牛肉')
    await expect(row).toHaveCount(1)
    await row.getByRole('button', { name: '通过' }).click()
    await closeConsole(page)

    await expect(page.getByText('已退菜')).toBeVisible()
    await expect(approvedName(page, '琥珀嫩牛肉')).toBeVisible()
    await expect(orderTotal(page).getByText('¥0.00')).toBeVisible()
  })

  test('REQ-002 边界: 无退菜申请时审批区不展示', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)

    await openConsole(page)
    await expect(consoleDialog(page).getByRole('heading', { name: '退菜审批' })).toHaveCount(0)
    await expect(consoleDialog(page).getByRole('listitem')).toHaveCount(0)
  })

  test('REQ-003 边界: 已上菜菜品不展示退菜按钮', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)

    await openConsole(page)
    await setServedInConsole(page)
    await closeConsole(page)

    await expect(page.getByRole('heading', { name: '这一锅，正在抵达' })).toBeVisible()
    await expect(page.getByText('菜品已上桌').first()).toBeVisible()
    await expect(page.getByRole('button', { name: '退菜 / 取消' })).toHaveCount(0)
  })

  test('REQ-004 边界: 驳回后切到已上菜仍不可发起退菜', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)

    await requestCancel(page, '琥珀嫩牛肉')
    await openConsole(page)
    await pendingRow(page, '琥珀嫩牛肉').getByRole('button', { name: '驳回' }).click()
    await setServedInConsole(page)
    await closeConsole(page)

    await expect(page.getByRole('button', { name: '退菜 / 取消' })).toHaveCount(0)
  })

  test('REQ-002 规则: 多个退菜申请可并存并逐条独立审批', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await addDish(page, '牛羊肉', '雪花肥牛卷')
    await submitOrder(page)

    await requestCancel(page, '琥珀嫩牛肉')
    await requestCancel(page, '雪花肥牛卷')

    await openConsole(page)
    await expect(consoleDialog(page).getByText('2 个待审批')).toBeVisible()
    const beefRow = pendingRow(page, '琥珀嫩牛肉')
    const rollRow = pendingRow(page, '雪花肥牛卷')
    await expect(beefRow).toHaveCount(1)
    await expect(rollRow).toHaveCount(1)

    await beefRow.getByRole('button', { name: '驳回' }).click()
    await expect(pendingRow(page, '琥珀嫩牛肉')).toHaveCount(0)
    await expect(pendingRow(page, '雪花肥牛卷')).toHaveCount(1)
    await expect(consoleDialog(page).getByText('1 个待审批')).toBeVisible()

    await rollRow.getByRole('button', { name: '通过' }).click()
    await expect(consoleDialog(page).getByRole('listitem')).toHaveCount(0)
    await closeConsole(page)

    await expect(page.getByText('已退菜')).toBeVisible()
    await expect(approvedName(page, '雪花肥牛卷')).toBeVisible()
    await expect(orderRow(page, '琥珀嫩牛肉').getByRole('button', { name: '退菜 / 取消' })).toBeVisible()
    await expect(orderTotal(page).getByText('¥42.00')).toBeVisible()
  })

  test('REQ-003 口径: 已退菜不计入结账小计与满减门槛', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await addDish(page, '锅底', '牛油麻辣锅')
    await submitOrder(page)
    await expect(orderTotal(page).getByText('¥101.00')).toBeVisible()

    await requestCancel(page, '琥珀嫩牛肉')
    await openConsole(page)
    await pendingRow(page, '琥珀嫩牛肉').getByRole('button', { name: '通过' }).click()
    await closeConsole(page)

    await page.getByRole('button', { name: '去结账' }).click()
    await expect(page.getByRole('heading', { name: '核对本桌账单' })).toBeVisible()
    await expect(page.getByRole('main').getByText('琥珀嫩牛肉')).toHaveCount(0)
    await expect(page.getByRole('main').getByText('牛油麻辣锅')).toBeVisible()
    await expect(page.getByText('菜品小计', { exact: true }).locator('..').getByText('¥59.00')).toBeVisible()
    await expect(page.getByText('会员菜品券').locator('..').getByText('-¥0.00')).toBeVisible()
    await expect(page.getByText('应付合计').locator('..').getByText('¥59.00')).toBeVisible()
  })

  test('REQ-002 已确认口径: 申请中切到已上菜仍可在控制台审批', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)
    await requestCancel(page, '琥珀嫩牛肉')

    await openConsole(page)
    await setServedInConsole(page)
    const row = pendingRow(page, '琥珀嫩牛肉')
    await expect(row).toHaveCount(1)
    await row.getByRole('button', { name: '通过' }).click()
    await closeConsole(page)

    await expect(page.getByText('已退菜')).toBeVisible()
    await expect(approvedName(page, '琥珀嫩牛肉')).toBeVisible()
  })

  test('REQ-002 兼容: 存在待审批项时售罄、服务响应与重置仍可用', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)
    await requestCancel(page, '琥珀嫩牛肉')

    // 桌边呼叫 → 控制台服务响应，验证新增审批区未影响服务响应区
    await page.getByRole('button', { name: '呼叫服务' }).first().click()
    const serviceDialog = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: '桌边服务' }) })
    await serviceDialog.getByRole('button', { name: /^加汤/ }).click()
    await serviceDialog.getByRole('button', { name: '关闭' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await openConsole(page)
    await expect(consoleSection(page, '服务响应')).toBeVisible()
    await expect(consoleSection(page, '菜品售罄开关')).toBeVisible()
    await expect(pendingRow(page, '琥珀嫩牛肉')).toHaveCount(1)

    await consoleDialog(page).getByRole('button', { name: '模拟服务员响应' }).click()
    await expect(page.getByText('服务员已响应呼叫')).toBeVisible()

    await consoleSection(page, '菜品售罄开关').getByRole('button', { name: '琥珀嫩牛肉' }).click()
    await expect(page.getByText('售罄状态已更新')).toBeVisible()
    await expect(pendingRow(page, '琥珀嫩牛肉')).toHaveCount(1)

    await consoleDialog(page).getByRole('button', { name: '一键重置演示' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /A08/ }).first()).toBeVisible()
  })

  test('REQ-002/003 i18n: 英文界面下审批区与审批结果文案完整', async ({ page }) => {
    await enterMenu(page)
    await addDish(page, '牛羊肉', '琥珀嫩牛肉')
    await submitOrder(page)
    await requestCancel(page, '琥珀嫩牛肉')
    await expect(page.getByText('退菜申请审核中')).toBeVisible()

    await page.getByRole('button', { name: '切换语言' }).click()
    await expect(page.getByText('Cancel request under review')).toBeVisible()

    await page.getByRole('button', { name: 'Demo Console' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'Cancel Approvals' })).toBeVisible()
    await expect(dialog.locator('section').filter({ has: page.getByRole('heading', { name: 'Cancel Approvals' }) }).getByText('1 pending')).toBeVisible()
    const row = dialog.getByRole('listitem').filter({ hasText: '琥珀嫩牛肉' })
    await expect(row).toContainText('× 1')
    await expect(row).toContainText('Ordered by 姚乾')

    await row.getByRole('button', { name: 'Approve' }).click()
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible()
    await expect(page.getByText('Cancel request under review')).toHaveCount(0)
    await expect(page.getByRole('main').getByText('¥0.00')).toBeVisible()
  })
})

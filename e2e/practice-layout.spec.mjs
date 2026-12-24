// P10 — màn luyện tập gọn: một thanh trên, một hàng nút dưới; đề và nút chính luôn thấy được, không bị che.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, clickChoice } from './fixtures.mjs'

async function startPractice(page) {
  await page.evaluate(() => {
    const q = questionBank.find((x) => x.subject === 'Physics' && x.type === 'multiple_choice')
    location.hash = `#/practice/${q.subject}/${q.grade}/${encodeURIComponent(q.topic)}`
  })
  await page.waitForSelector('#practice-stage .opt')
  await page.waitForSelector('#p7-tools-open', { state: 'attached' })
  await settle(page)
  return page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
}
// Phần tử nằm trọn trong màn hình và không bị phần tử khác đè lên tâm.
const reachable = (page, sel) => page.locator(sel).evaluate((el) => {
  const r = el.getBoundingClientRect()
  const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && (el === hit || el.contains(hit))
})

for (const [width, height] of [[360, 640], [360, 780], [390, 844], [768, 1024]]) {
  test(`${width}×${height}: phương án đầu và mọi nút thao tác đều bấm được ngay, không cuộn`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height })
    await openApp(page, '#/bank')
    const qid = await startPractice(page)
    for (const s of ['[data-action="exit-practice"]', '[data-action="open-palette"]', '.pr-more', '[data-action="check-question"]', '[data-action="next-q"]', '[data-action="toggle-flag"]']) {
      expect(await reachable(page, s), s).toBe(true)
    }
    const optBottom = await page.locator('#practice-stage .opt').first().evaluate((e) => e.getBoundingClientRect().bottom)
    const barTop = await page.locator('.pr-actions').evaluate((e) => e.getBoundingClientRect().top)
    expect(optBottom).toBeLessThan(barTop)
    await expect(page.locator('#site-header')).toBeHidden()
    await expect(page.locator('#tabbar')).toBeHidden()
    await clickChoice(page, `q_${qid}`, 'B')
    await page.locator('[data-action="check-question"]').click()
    await expect(page.locator('.explain-box')).toBeVisible()
    await expect(page.locator('#practice-actions [data-action="next-q"]')).toBeFocused()
    expect(await reachable(page, '#practice-actions [data-action="next-q"]')).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })
}

test('điện thoại: menu ⋯ chứa đủ tùy chọn, Esc đóng và trả focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/bank')
  await startPractice(page)
  const more = page.getByRole('button', { name: 'Tùy chọn khác' })
  await expect(page.getByRole('button', { name: 'Kết thúc' })).toBeHidden()
  await more.click()
  for (const name of ['Tùy chỉnh cỡ chữ và đọc to', 'Chế độ tập trung', 'Công cụ', 'Làm lại tất cả', 'Kết thúc']) await expect(page.getByRole('button', { name })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Kết thúc' })).toBeHidden()
  await expect(more).toBeFocused()
  await more.click()
  await page.getByRole('button', { name: 'Tùy chỉnh cỡ chữ và đọc to' }).click()
  await expect(page.locator('.fx-pop')).toBeVisible()
})

test('ngăn kéo danh sách câu: chọn câu thì đóng và chuyển đúng câu; câu gắn cờ tìm lại được', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/bank')
  await startPractice(page)
  await page.locator('[data-action="toggle-flag"]').click()
  await page.locator('[data-action="open-palette"]').click()
  await page.getByRole('dialog').getByRole('button', { name: /^Câu 3,/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('#practice-count')).toContainText('Câu 3/')
  await page.locator('[data-action="open-palette"]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Tới câu đã đánh dấu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('#practice-count')).toContainText('Câu 1/')
  expect(errors).toEqual([])
})

test('nút thoát: bài dở được lưu, về trang môn học và menu hiện lại', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/bank')
  const qid = await startPractice(page)
  await clickChoice(page, `q_${qid}`, 'A')
  await page.locator('[data-action="exit-practice"]').click()
  await page.waitForFunction(() => location.hash === '#/bank/Physics')
  await expect(page.locator('#tabbar')).toBeVisible()
  await expect(page.locator('#toast-root')).toContainText('Đã lưu bài đang làm dở')
  await page.evaluate(() => { location.hash = '#/practice/resume' })
  await expect(page.locator(`input[name="q_${qid}"][value="A"]`)).toBeChecked()
  expect(errors).toEqual([])
})

test('không tìm thấy bài: điện thoại vẫn còn menu để đi tiếp', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/practice/resume')
  await expect(page.locator('#tabbar')).toBeVisible()
})

test('máy tính 1280px: tùy chọn nằm ngang trong một thanh, không cần mở menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openApp(page, '#/bank')
  await startPractice(page)
  await expect(page.locator('.pr-more')).toBeHidden()
  for (const s of ['[data-fx="focus"]', '#p7-tools-open', '[data-action="reset-practice"]', '#pr-tools [data-action="finish-practice"]', '[data-action="check-question"]']) expect(await reachable(page, s), s).toBe(true)
  expect(await page.locator('.pr-bar').evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(72)
})

for (const theme of ['light', 'dark']) {
  test(`menu ⋯, ngăn kéo và lời giải ở 360px · ${theme}: không vi phạm axe`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 360, height: 780 })
    await openApp(page, '#/bank', { theme })
    const qid = await startPractice(page)
    const scan = async (label) => {
      await page.waitForTimeout(300)
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(res.violations.map((v) => `${label} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    }
    await clickChoice(page, `q_${qid}`, 'A')
    await page.locator('[data-action="check-question"]').click()
    await scan('lời giải')
    await page.locator('.pr-more').click()
    await scan('menu')
    await page.keyboard.press('Escape')
    await page.locator('[data-action="open-palette"]').click()
    await scan('ngăn kéo')
  })
}

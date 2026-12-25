// P11 — một hệ giao diện: đầu trang thống nhất, bộ lọc gọn trên điện thoại, màu nhấn và bo góc đổi bằng token.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, seedHistory } from './fixtures.mjs'

const PAGES = ['#/bank', '#/exams', '#/review', '#/stats', '#/history', '#/profile', '#/mistakes', '#/flashcards', '#/plan', '#/ai-quiz', '#/builder', '#/privacy', '#/check-ai']

for (const width of [360, 1280]) {
  test(`${width}px: tiêu đề mọi trang cùng lề trái, cùng cỡ và cùng khoảng cách với header`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }) // đo vị trí cuối, không đo giữa hiệu ứng vào trang
    await page.setViewportSize({ width, height: 800 })
    await openApp(page, '#/bank')
    const seen = {}
    for (const hash of PAGES) {
      await page.evaluate((h) => { location.hash = h }, hash)
      await settle(page)
      seen[hash] = await page.evaluate(() => {
        const h1 = document.querySelector('#view h1'), r = h1.getBoundingClientRect(), v = document.querySelector('#view').getBoundingClientRect()
        return `x${Math.round(r.left)} y${Math.round(r.top - v.top)} ${getComputedStyle(h1).fontSize}`
      })
    }
    expect(new Set(Object.values(seen)).size, JSON.stringify(seen, null, 1)).toBe(1)
  })
}

test('ngân hàng câu hỏi 360×780: thấy chuyên đề đầu tiên mà không cần cuộn; trang không tràn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/bank')
  const m = await page.evaluate(() => ({
    title: document.querySelector('#bank-results .ls-row h3').getBoundingClientRect().bottom,
    bar: document.querySelector('#tabbar').getBoundingClientRect().top,
    over: document.documentElement.scrollWidth - innerWidth,
  }))
  expect(m.title).toBeLessThan(m.bar)
  expect(m.over).toBeLessThanOrEqual(0)
  // hàng lọc vuốt ngang vẫn dùng được bằng bàn phím: focus thì tự cuộn tới
  const last = page.locator('#bank-subjects .chip').last()
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 0.9 })
})

const BRAND = { indigo: 'rgb(62, 94, 171)', teal: 'rgb(30, 112, 106)', purple: 'rgb(122, 74, 150)', amber: 'rgb(139, 83, 24)', rose: 'rgb(161, 55, 83)' }
for (const theme of ['light', 'dark']) {
  for (const accent of Object.keys(BRAND)) {
    test(`màu nhấn ${accent} · ${theme}: ứng dụng và landing cùng đổi, không vi phạm axe`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 390, height: 844 })
      await openApp(page, '#/bank', { theme, extra: { labluyen_prefs: { v: 1, accent } } })
      for (const hash of ['#/bank', '#/exams', '#/plan']) {
        await page.evaluate((h) => { location.hash = h }, hash)
        await settle(page)
        await page.waitForTimeout(250)
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(res.violations.map((v) => `${hash} ${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
      }
      expect(await page.locator('.btn-primary').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(BRAND[accent])
      await page.goto('/')
      expect(await page.locator('.ln-btn-primary').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(BRAND[accent])
    })
  }
}

test('bo góc "Vuông" đổi cả thẻ trong ứng dụng lẫn nút ở landing', async ({ page }) => {
  await openApp(page, '#/bank', { extra: { labluyen_prefs: { v: 1, radius: 'sharp' } } })
  const radius = (sel) => page.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))
  expect(await radius('#bank-results .card')).toBeLessThanOrEqual(7)
  await page.goto('/')
  expect(await radius('.ln-btn-primary')).toBeLessThanOrEqual(7)
})

test('lời giải câu hàm số có đồ thị kéo được, chỉ xuất hiện sau khi kiểm tra đáp án', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, `#/practice/Math/12/${encodeURIComponent('Ứng dụng đạo hàm khảo sát hàm số')}`)
  await settle(page)
  await page.waitForSelector('#practice-stage article[data-qid="mat_12_01"]')
  await expect(page.locator('[data-p7s="graph"]')).toHaveCount(0)
  await page.locator('#practice-stage .opt').nth(1).click()
  await page.locator('[data-action="check-question"]:visible').first().click()
  const open = page.locator('[data-p7s="graph"]')
  await open.click()
  await expect(open).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.p7-graph .gp-dot')).toBeInViewport()
  const range = page.getByRole('slider', { name: /y = x³ − 3x² \+ 2/ })
  await range.focus()
  await page.keyboard.press('End')
  await expect(page.locator('.p7-graph .gp-read')).toContainText('đang đi lên')
  const res = await new AxeBuilder({ page }).include('.p7-graph').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(res.violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

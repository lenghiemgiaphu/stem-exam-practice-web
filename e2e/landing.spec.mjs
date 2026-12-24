// Landing React "/" và trang quản trị: trợ năng, tràn ngang, tương phản nút chính (P9 — trước đó e2e chỉ quét route của SPA).
import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './fixtures.mjs'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function open(page, url, width, theme) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
  await page.addInitScript((t) => localStorage.setItem('labluyen_theme', t), theme)
  await page.setViewportSize({ width, height: 800 })
  await page.goto(url)
  await page.waitForLoadState('load')
}

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`landing · ${width}px · ${theme}: không vi phạm axe, không tràn ngang`, async ({ page, errors }) => {
      await open(page, '/', width, theme)
      await expect(page.locator('h1')).toBeVisible()
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)) }
        scrollTo(0, 0)
      })
      await page.waitForTimeout(400)
      const res = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
      expect(errors).toEqual([])
    })
  }
}

// Axe không kết luận được tương phản trên nền gradient → tự tính với từng màu mốc trong vùng nút nhìn thấy.
test('nút chính của landing: chữ đạt ≥ 4,5:1 trên hai màu chính của gradient (sáng và tối)', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await open(page, '/', 1280, theme)
    const rows = await page.evaluate(() => {
      const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const rgbs = (s) => [...s.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].map((m) => m.slice(1, 4).map(Number))
      return [...document.querySelectorAll('.landing .ln-btn-primary')].map((e) => {
        const c = getComputedStyle(e)
        const fg = lum(rgbs(c.color)[0])
        const ratios = rgbs(c.backgroundImage).slice(0, 2).map((x) => { const bg = lum(x); return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) })
        return { text: e.textContent.trim(), n: ratios.length, min: Math.min(...ratios) }
      })
    })
    expect(rows.length).toBeGreaterThanOrEqual(3)
    for (const r of rows) {
      expect(r.n, `${theme}: "${r.text}" mất nền gradient`).toBe(2)
      expect(r.min, `${theme}: "${r.text}"`).toBeGreaterThanOrEqual(4.5)
    }
  }
})

test('trang quản trị khi chưa đăng nhập: không vi phạm axe, không tràn ngang ở 360px', async ({ page }) => {
  await open(page, '/admin/analytics', 360, 'light')
  const res = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  expect(res.violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
})

// Quét axe-core cho mọi route (sáng/tối × 390/1280px). Ghi báo cáo vào test-results/a11y.json.
// Quy tắc (P8): MỌI route phải không có vi phạm WCAG A/AA (kể cả mức moderate/minor chỉ ghi nhận vào báo cáo). Mức serious/critical làm test đỏ.
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs'
import { test, expect, openApp, settle, seedHistory, ROUTES } from './fixtures.mjs'

const OUT = 'test-results/a11y.ndjson'
fs.mkdirSync('test-results', { recursive: true })

for (const width of [390, 1280]) {
  for (const theme of ['light', 'dark']) {
    for (const hash of ROUTES) {
      test(`axe ${hash} · ${width}px · ${theme}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' }) // tắt hiệu ứng xuất hiện để đo màu thật
        await page.setViewportSize({ width, height: width < 600 ? 844 : 800 })
        await openApp(page, '#/', { theme })
        await seedHistory(page, { attempts: 2, count: 6, wrong: 2 })
        await page.evaluate((h) => { location.hash = h }, hash)
        await settle(page)
        await page.waitForTimeout(400)
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
        for (const v of res.violations) fs.appendFileSync(OUT, JSON.stringify({ route: hash, width, theme, id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, data: v.nodes.slice(0, 3).map((n) => { const d = (n.any[0] && n.any[0].data) || {}; return `${n.target.join(' ')} fg=${d.fgColor} bg=${d.bgColor} ratio=${d.contrastRatio} need=${d.expectedContrastRatio}` }), sample: v.nodes.slice(0, 2).map((n) => n.target.join(' ')) }) + '\n')
        expect(bad.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`)).toEqual([])
      })
    }
  }
}

// C.2 — khung focus trên tiêu đề bước (tabindex="-1"): không hiện khi bấm chuột, vẫn hiện khi dùng bàn phím; focus vẫn được chuyển.
import { test, expect, openApp, settle, clickChoice } from './fixtures.mjs'
test.use({ viewport: { width: 1280, height: 900 } })

async function toStep2(page, via) {
  await openApp(page, '#/builder'); await settle(page)
  await clickChoice(page, 'subject', 'Physics'); await clickChoice(page, 'template', 'free')
  const next = page.locator('[data-b=next]')
  if (via === 'mouse') await next.click()
  else { await next.focus(); await page.keyboard.press('Enter') }
  await expect(page.locator('#p7b-h')).toContainText('Bước 2')
}
const ring = (page) => page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { id: e.id, focusVisible: e.matches(':focus-visible'), outline: cs.outlineStyle, w: cs.outlineWidth } })

test('bấm chuột: focus chuyển tới tiêu đề bước nhưng KHÔNG vẽ khung', async ({ page }) => {
  await toStep2(page, 'mouse')
  const r = await ring(page)
  expect(r.id).toBe('p7b-h')
  expect(r.outline === 'none' || r.w === '0px').toBe(true)
})
test('bàn phím: focus chuyển tới tiêu đề bước và CÓ khung focus', async ({ page }) => {
  await toStep2(page, 'keyboard')
  const r = await ring(page)
  expect(r.id).toBe('p7b-h')
  expect(r.focusVisible).toBe(true)
  expect(r.outline).not.toBe('none')
})

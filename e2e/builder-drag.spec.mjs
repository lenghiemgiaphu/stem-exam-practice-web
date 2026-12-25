// C.4 — kéo-thả sắp xếp câu hỏi trong Trình tạo đề bằng Pointer Events: chuột và CẢM ỨNG thật (CDP touch), cùng nút ▲▼ cho bàn phím.
import { test, expect, openApp, settle, clickChoice } from './fixtures.mjs'
test.use({ viewport: { width: 1280, height: 1000 }, hasTouch: true })

async function pick5(page) {
  await openApp(page, '#/builder'); await settle(page)
  await clickChoice(page, 'subject', 'Physics'); await clickChoice(page, 'template', 'free')
  await page.locator('[data-b=next]').click(); await settle(page)
  await page.locator('[data-b=count][data-type=multiple_choice]').fill('5')
  await page.locator('[data-b=random]').click()
  await expect(page.locator('#p7b-picked-list li')).toHaveCount(5)
}
const order = (page) => page.$$eval('#p7b-picked-list li', (l) => l.map((x) => x.dataset.id))
// Cuộn MỘT lần (giữa danh sách) rồi mới đo tọa độ, để các toạ độ đo ra cùng một khung hình.
const settleScroll = async (page) => {
  await page.locator('#p7b-picked-list li').nth(2).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}
const center = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }

test('tay nắm đạt vùng chạm ≥ 44px (cả ở 390px)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await pick5(page)
  const b = await page.locator('#p7b-picked-list li [data-b=grip]').first().boundingBox()
  const px = (n) => Math.round(n * 100) / 100 // Firefox trả 43,999996 cho đúng 44px
  expect(px(b.width)).toBeGreaterThanOrEqual(44); expect(px(b.height)).toBeGreaterThanOrEqual(44)
})

test('chuột: kéo câu 2 xuống vị trí câu 4', async ({ page, errors }) => {
  await pick5(page)
  const before = await order(page)
  await settleScroll(page)
  const g = await center(page.locator('#p7b-picked-list li').nth(1).locator('[data-b=grip]'))
  const t = await center(page.locator('#p7b-picked-list li').nth(3))
  await page.mouse.move(g.x, g.y); await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(g.x + (t.x - g.x) * i / 8, g.y + (t.y - g.y) * i / 8)
  await page.mouse.up()
  expect(await order(page)).toEqual([before[0], before[2], before[3], before[1], before[4]])
  expect(errors).toEqual([])
})

test('CẢM ỨNG (CDP touch): kéo câu 4 lên vị trí câu 2; thả ngoài hàng thì không đổi', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP chỉ có trên Chromium; Safari và Firefox phải thử kéo bằng tay')
  await pick5(page)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] })
  const before = await order(page)
  await settleScroll(page)
  const g = await center(page.locator('#p7b-picked-list li').nth(3).locator('[data-b=grip]'))
  const t = await center(page.locator('#p7b-picked-list li').nth(1))
  await touch('touchStart', g)
  for (let i = 1; i <= 8; i++) await touch('touchMove', { x: g.x + (t.x - g.x) * i / 8, y: g.y + (t.y - g.y) * i / 8 })
  await touch('touchEnd')
  await expect.poll(() => order(page)).toEqual([before[0], before[3], before[1], before[2], before[4]])
  // thả ngoài vùng danh sách → hủy, thứ tự giữ nguyên
  const now = await order(page)
  await settleScroll(page)
  const g2 = await center(page.locator('#p7b-picked-list li').nth(0).locator('[data-b=grip]'))
  await touch('touchStart', g2); await touch('touchMove', { x: g2.x, y: 5 }); await touch('touchEnd')
  expect(await order(page)).toEqual(now)
  expect(errors).toEqual([])
})

test('bàn phím: nút ▲▼ vẫn đổi thứ tự', async ({ page }) => {
  await pick5(page)
  const before = await order(page)
  await page.locator('#p7b-picked-list li').nth(1).locator('[data-b=up]').click()
  expect(await order(page)).toEqual([before[1], before[0], ...before.slice(2)])
})

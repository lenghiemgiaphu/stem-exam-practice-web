// Duyệt mọi route SPA: không lỗi JS, không tràn ngang, không rơi vào "không tìm thấy" — 360px/390px/1280px × sáng/tối.
import { test, expect, openApp, settle, seedHistory, ROUTES } from './fixtures.mjs'

const VIEWPORTS = [{ name: '360', width: 360, height: 780 }, { name: '390', width: 390, height: 844 }, { name: '1280', width: 1280, height: 800 }]
for (const vp of VIEWPORTS) {
  for (const theme of ['light', 'dark']) {
    test.describe(`${vp.name}px · ${theme}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } })
      for (const hash of ROUTES) {
        test(`route ${hash}`, async ({ page, errors }) => {
          await openApp(page, hash, { theme })
          await settle(page)
          const info = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            text: document.querySelector('#view').innerText.slice(0, 400),
            dark: document.documentElement.classList.contains('dark') || document.documentElement.dataset.theme === 'dark',
          }))
          expect(info.overflow, `tràn ngang ${info.overflow}px`).toBeLessThanOrEqual(1)
          expect(info.text).not.toMatch(/không tìm thấy trang|Không tải được mô-đun/i)
          expect(errors).toEqual([])
        })
      }
    })
  }
}

// Phông dự phòng khác nhau giữa các máy. Giãn chữ để mô phỏng phông rộng, không phụ thuộc phông đã cài.
for (const width of [360, 390]) {
  test(`thẻ ghi nhớ ở ${width}px: chữ rộng hơn bình thường vẫn không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await openApp(page, '#/flashcards')
    await settle(page)
    await page.addStyleTag({ content: '#view .p7-cards-page * { letter-spacing: .08em !important; }' })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `tràn ngang ${overflow}px`).toBeLessThanOrEqual(1)
  })
}

test('có dữ liệu lịch sử: các trang phụ thuộc dữ liệu vẫn dựng được ở 390px', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 2, count: 6, wrong: 2 })
  for (const hash of ['#/', '#/history', '#/stats', '#/mistakes', '#/profile', '#/plan']) {
    await page.evaluate((h) => { location.hash = h }, hash)
    await settle(page)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${hash} tràn ngang`).toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})

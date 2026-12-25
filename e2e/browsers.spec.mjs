// Những chỗ Safari và Firefox xử sự khác Chromium. Chạy trên cả ba: `pnpm e2e`, `PW_BROWSER=webkit pnpm e2e`, `PW_BROWSER=firefox pnpm e2e`.
import { test, expect, openApp, settle, seedHistory } from './fixtures.mjs'

test('mở trang khác khi đang ở cuối trang dài: trang mới luôn bắt đầu từ trên cùng', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await openApp(page, '#/exams')
  for (const hash of ['#/', '#/privacy', '#/bank', '#/about', '#/exams']) {
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await page.evaluate((h) => { location.hash = h }, hash)
    await settle(page)
    expect(await page.evaluate(() => Math.round(scrollY)), hash).toBe(0)
  }
  expect(errors).toEqual([])
})

test.describe('màn hình cảm ứng', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true })
  test('mọi ô nhập có chữ từ 16px, kể cả khi chọn cỡ chữ nhỏ, để iPhone không tự phóng to trang', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright trên Firefox không báo pointer: coarse; quy tắc này nhắm vào iPhone')
    await openApp(page, '#/', { extra: { labluyen_prefs: { v: 1, fontSize: 'sm' } } })
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    for (const hash of ['#/bank', '#/stats', '#/ai-quiz', '#/flashcards', '#/live/join', '#/live/host', '#/builder', '#/profile']) {
      await page.evaluate((h) => { location.hash = h }, hash)
      await settle(page)
      const small = await page.evaluate(() => [...document.querySelectorAll('#view :is(input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=hidden]), select, textarea)')]
        .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `${e.tagName}#${e.id}`))
      expect(small, hash).toEqual([])
    }
  })
})

for (const theme of ['light', 'dark']) {
  test(`${theme}: ô chọn tự vẽ mũi tên, không dùng kiểu mặc định của hệ điều hành`, async ({ page }) => {
    for (const hash of ['#/ai-quiz', '#/live/host']) {
      await openApp(page, hash, { theme })
      await settle(page)
      const s = await page.locator('#view select:is(.field, .ar-input)').first().evaluate((e) => { const c = getComputedStyle(e); return [c.appearance, c.backgroundImage.slice(0, 8), c.backgroundRepeat] })
      expect(s, hash).toEqual(['none', 'url("dat', 'no-repeat'])
    }
  })
}

test('nút không tự nhận focus khi bấm (như Safari): đóng hộp thoại xong focus vẫn về đúng nút đã mở', async ({ page, errors }) => {
  await openApp(page, '#/exams')
  await page.evaluate(() => document.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) { e.preventDefault(); document.activeElement?.blur() }
  }, true))
  const open = page.locator('[data-action="open-exam-settings"]').nth(2)
  await open.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('[data-action="close-modal"]').first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(open).toBeFocused()
  expect(errors).toEqual([])
})

test('chuyển sang ứng dụng khác: bài luyện tập được lưu ngay, không đợi pagehide', async ({ page }) => {
  await openApp(page, '#/bank')
  const saved = await page.evaluate(() => {
    const list = questionBank.filter((q) => q.type === 'multiple_choice').slice(0, 2)
    window.LabApp.startPracticeSession({ list, meta: { subject: list[0].subject, grade: list[0].grade, topic: list[0].topic }, heading: 'E2E' })
    document.querySelector('#practice-stage input[type=radio]').click()
    localStorage.removeItem('labluyen_practice_guest')
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    return JSON.parse(localStorage.getItem('labluyen_practice_guest') || 'null')
  })
  expect(Object.keys(saved?.answers || {})).toHaveLength(1)
})

test('xuất kết quả cho giáo viên: tệp tải về đọc được', async ({ page }) => {
  await openApp(page, '#/')
  await seedHistory(page)
  await page.evaluate(() => { location.hash = '#/stats' })
  await settle(page)
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất kết quả gửi giáo viên' }).click()])
  const chunks = []
  for await (const c of await file.createReadStream()) chunks.push(c)
  expect(JSON.parse(Buffer.concat(chunks).toString()).kind).toBe('labluyen-results')
})

test('320px: trang Thẻ ghi nhớ không tràn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await openApp(page, '#/flashcards')
  await settle(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('ô tìm kiếm nhanh không bị vẽ thêm khung focus mặc định', async ({ page }) => {
  await openApp(page, '#/')
  await page.keyboard.press('Control+k')
  const input = page.locator('.cmdk-input')
  await expect(input).toBeFocused()
  expect(await input.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('none')
})

test('tải lại trang Thành tích khi game.js về chậm hơn tệp nạp lười: trang vẫn dựng đủ', async ({ page, errors }) => {
  await page.route('**/game.js', async (r) => { await new Promise((ok) => setTimeout(ok, 600)); await r.continue() })
  await openApp(page, '#/profile')
  await expect(page.locator('[data-p7b=file]')).toBeAttached()
  await expect(page.locator('#view')).not.toContainText('Không tìm thấy nội dung')
  expect(errors).toEqual([])
})

test('mở bài luyện lại từ cuối Sổ tay lỗi sai: đề bài nằm trong tầm mắt, không bị thanh trên che', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 440 })
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 4, count: 6, wrong: 4 })
  await page.evaluate(() => { location.hash = '#/mistakes' })
  await settle(page)
  const again = page.locator('[data-p7m="practice-topic"]').last()
  await again.scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  await again.click()
  await expect(page.locator('#practice-stage .q-text').first()).toBeInViewport()
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(0)
})

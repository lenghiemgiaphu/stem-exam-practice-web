// P9.2 — thống kê tắt mặc định, chỉ gửi khi tự bật; xóa dữ liệu phía máy chủ (API được giả lập, việc xóa thật kiểm ở tests/erase.test.mjs).
import { test, expect, openApp, settle } from './fixtures.mjs'

async function mockApi(page, erase = { status: 200, body: { ok: true, erasedAt: '2026-12-24T01:00:00.000Z', deleted: { question_attempts: 7, study_sessions: 2 } } }) {
  const calls = []
  await page.route('**/api/analytics/**', async (route) => {
    const path = new URL(route.request().url()).pathname.split('/').pop()
    calls.push({ path, url: route.request().url(), body: JSON.parse(route.request().postData() || '{}') })
    if (path === 'erase') return route.fulfill({ status: erase.status, json: erase.body })
    return route.fulfill({ json: { ok: true, sessionId: '00000000-0000-4000-8000-000000000001', questionIds: [] } })
  })
  return calls
}
const goto = async (page, hash) => { await page.evaluate((h) => { location.hash = h }, hash); await settle(page) }
const toggle = (page) => page.locator('[data-p7ctl="toggle"]')
const status = (page) => page.locator('[data-p7ctl="status"]')

/** Làm và kiểm tra một câu luyện tập, rồi rời trang (đủ để sinh mọi loại sự kiện: start, attempts, abandon). */
async function practiceOne(page) {
  await page.evaluate(() => localStorage.removeItem('labluyen_practice_guest')) // luôn bắt đầu bài mới, không mở lại bài dở (P9.1)
  await page.evaluate(() => { const q = questionBank.find((x) => x.type === 'multiple_choice'); location.hash = `#/practice/${q.subject}/${q.grade}/${encodeURIComponent(q.topic)}` })
  await page.waitForSelector('#practice-stage .opt')
  await page.locator('#practice-stage .opt').first().click()
  await page.locator('[data-action="check-question"]').click()
  await goto(page, '#/bank')
}

test('người mới: không request thống kê nào được gửi khi học, tải lại hay xem trang ôn tập', async ({ page, errors }) => {
  const calls = await mockApi(page)
  await openApp(page, '#/')
  await practiceOne(page)
  await page.reload(); await settle(page)
  await goto(page, '#/review')
  await expect(page.locator('#view')).toContainText('Ôn tập ngắt quãng đang tắt')
  await goto(page, '#/privacy')
  await expect(toggle(page)).not.toBeChecked()
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('tự bật ở trang ôn tập → bắt đầu gửi; tắt lại → ngừng ngay, kể cả sau khi tải lại', async ({ page, errors }) => {
  const calls = await mockApi(page)
  await openApp(page, '#/review'); await settle(page)
  await page.locator('#review-optin').click()
  await expect(page.locator('#view')).toContainText('Bạn đã ôn xong hôm nay')
  await practiceOne(page)
  await expect.poll(() => [...new Set(calls.map((c) => c.path))].sort()).toEqual(['attempts', 'due-review', 'identify', 'session'])
  await goto(page, '#/privacy')
  await expect(toggle(page)).toBeChecked()
  await toggle(page).uncheck()
  await expect(status(page)).toContainText('Đã tắt')
  calls.length = 0
  await page.reload(); await settle(page)
  await practiceOne(page)
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('gia sư AI: chỉ xin máy chủ ghi số liệu khi đã bật thống kê', async ({ page }) => {
  await mockApi(page)
  const bodies = []
  await page.route('**/api/ai-explain', (route) => { bodies.push(JSON.parse(route.request().postData())); return route.fulfill({ json: { answer: 'ok', interactionId: null } }) })
  await openApp(page, '#/')
  const ask = () => page.evaluate(() => AITutor.ask({}, [{ role: 'user', text: 'hỏi' }], {}).catch(() => {}))
  await ask()
  await page.evaluate(() => Analytics.setOptIn(true))
  await ask()
  expect(bodies.map((b) => b.stats)).toEqual([undefined, true])
})

test('bật cho khách không kéo theo tài khoản khác; xóa dữ liệu trên thiết bị đưa về tắt', async ({ page }) => {
  const calls = await mockApi(page)
  await openApp(page, '#/privacy'); await settle(page)
  await toggle(page).check()
  await expect(status(page)).toContainText('Đã bật')
  const other = await page.evaluate(() => {
    const desc = Object.getOwnPropertyDescriptor(Auth, 'user')
    Object.defineProperty(Auth, 'user', { configurable: true, get: () => ({ uid: 'hoc-sinh-khac' }) })
    const on = Analytics.isOptedIn()
    Object.defineProperty(Auth, 'user', desc)
    return on
  })
  expect(other).toBe(false)
  expect(await page.evaluate(() => { const before = Analytics.isOptedIn(); LabP7.wipeLocalData(); return before })).toBe(true)
  calls.length = 0
  await page.reload(); await settle(page)
  await expect(toggle(page)).not.toBeChecked()
  expect(calls).toEqual([])
})

test('xóa trên máy chủ: phải xác nhận, hiện biên nhận, về tắt; mã người học không nằm trong URL', async ({ page }) => {
  const calls = await mockApi(page)
  await openApp(page, '#/privacy'); await settle(page)
  await toggle(page).check()
  await goto(page, '#/review')
  const id = await page.evaluate(() => Analytics.getUserId())
  await goto(page, '#/privacy')
  await page.locator('[data-p7ctl="open"]').click()
  expect(calls.some((c) => c.path === 'erase')).toBe(false)
  await page.locator('[data-p7ctl="do"]').click()
  await expect(status(page)).toContainText('7 lượt trả lời, 2 phiên học')
  expect(calls.find((c) => c.path === 'erase').body).toEqual({ userId: id, confirm: true })
  await expect(toggle(page)).not.toBeChecked()
  expect(calls.some((c) => c.path === 'due-review')).toBe(true)
  expect(calls.filter((c) => c.url.includes('anon_'))).toEqual([])
})

test('đang tắt vẫn xóa được dữ liệu cũ; máy chủ lỗi thì báo chưa xóa, không báo thành công giả', async ({ page }) => {
  const calls = await mockApi(page, { status: 500, body: { ok: false } })
  await openApp(page, '#/privacy'); await settle(page)
  await page.locator('[data-p7ctl="open"]').click()
  await page.locator('[data-p7ctl="do"]').click()
  await expect(status(page)).toContainText('Chưa xóa được')
  expect(calls.map((c) => c.path)).toEqual(['erase'])
})

// E.3/E.4 — trang Quyền riêng tư & dữ liệu (nạp lười) và nút "Xóa toàn bộ dữ liệu trên thiết bị" (xác nhận hai bước).
import { test, expect, openApp, settle, seedHistory } from './fixtures.mjs'
test.use({ viewport: { width: 1280, height: 900 } })

test('#/privacy: vào thẳng URL, có nhãn bản nháp, bảng dữ liệu đúng, liên kết ở footer/Ctrl+K', async ({ page, errors }) => {
  const loaded = []
  page.on('request', (r) => { if (r.url().endsWith('.js')) loaded.push(r.url().split('/').pop()) })
  await openApp(page, '#/privacy')
  await settle(page)
  await expect(page.locator('h1')).toContainText('Quyền riêng tư')
  await expect(page.locator('.p7-draft')).toContainText('Bản nháp kỹ thuật')
  await expect(page.locator('.p7-draft')).toContainText('dưới 18 tuổi')
  await expect(page.locator('#view')).toContainText('Gemini')
  await expect(page.locator('#view')).toContainText('6 giờ')
  await expect(page.locator('#view')).toContainText('chưa có')
  expect(loaded).toContain('privacy.js')
  // không tuyên bố tuân thủ
  expect(await page.locator('#view').innerText()).not.toMatch(/tuân thủ (GDPR|COPPA|luật|nghị định)|đạt chuẩn|an toàn tuyệt đối/i)
  await expect(page.locator('#site-footer a[href="#/privacy"]')).toHaveCount(1)
  await page.goto('/index.html#/'); await settle(page)
  await page.keyboard.press('Control+k')
  await page.keyboard.type('quyen rieng tu')
  await expect(page.locator('.cmdk-item', { hasText: 'Quyền riêng tư' }).first()).toBeVisible()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => location.hash === '#/privacy')
  await expect(page.locator('h1')).toContainText('Quyền riêng tư')
  expect(errors).toEqual([])
})

test('#/privacy: bảng cục bộ phản ánh dữ liệu thật trên thiết bị', async ({ page }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 1, count: 4, wrong: 1 })
  await page.evaluate(() => { location.hash = '#/privacy' }); await settle(page)
  const row = page.locator('tr', { hasText: 'Lịch sử làm bài' })
  await expect(row).toContainText(/1 mục/)
})

test('xóa dữ liệu: hai bước, phải tích xác nhận; chỉ xóa labluyen_*, khóa ngoài vẫn còn', async ({ page, errors }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 2, count: 4, wrong: 1 })
  await page.evaluate(() => { localStorage.setItem('firebase:authUser:test', 'giu'); localStorage.setItem('khac_app', 'giu') })
  await page.evaluate(() => { location.hash = '#/profile' }); await settle(page)
  const openBtn = page.locator('[data-p7w=open]')
  await expect(openBtn).toBeVisible({ timeout: 10000 })
  const doBtn = page.locator('[data-p7w=do]')
  await expect(page.locator('#p7-wipe-confirm')).toBeHidden()
  await openBtn.click()                                            // bước 1
  await expect(page.locator('#p7-wipe-confirm')).toBeVisible()
  await expect(page.locator('#p7-wipe-confirm')).toContainText('sao lưu')
  await expect(doBtn).toBeDisabled()                               // chưa tích → không xóa được
  await page.locator('[data-p7w=cancel]').click()
  expect(await page.evaluate(() => window.LabApp.Store.list().length)).toBe(2)   // hủy → dữ liệu còn
  await openBtn.click()
  await page.locator('[data-p7w=ack]').check()
  await expect(doBtn).toBeEnabled()                                // bước 2
  const nav = page.waitForEvent('load')
  await doBtn.click()
  await nav
  await page.waitForFunction(() => !!window.LabApp)
  const left = await page.evaluate(() => ({
    mine: Object.keys(localStorage).filter((k) => k.startsWith('labluyen_')),
    firebase: localStorage.getItem('firebase:authUser:test'), other: localStorage.getItem('khac_app'),
    history: window.LabApp.Store.list().length,
  }))
  expect(left.history).toBe(0)
  expect(left.firebase).toBe('giu'); expect(left.other).toBe('giu')
  expect(errors).toEqual([])
})

// P9.1 — phiên luyện tập sống sót khi tải lại/đóng tab; đề bài nằm trong màn hình đầu tiên trên điện thoại.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, seedHistory, clickChoice } from './fixtures.mjs'

async function startPractice(page) {
  const { href, first } = await page.evaluate(() => {
    const q = questionBank.find((x) => x.subject === 'Physics' && x.type === 'multiple_choice')
    return { href: `#/practice/${q.subject}/${q.grade}/${encodeURIComponent(q.topic)}`, first: q }
  })
  await page.evaluate((h) => { location.hash = h }, href)
  await page.waitForSelector('#practice-stage .opt')
  await settle(page)
  return { href, first }
}
const progress = (page) => page.locator('#practice-progress-text').textContent()

test('tải lại trang: giữ câu trả lời, câu đang xem và đã kiểm tra; kết thúc thì xóa bản lưu', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await startPractice(page)
  const qid = await page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, 'B')
  await page.locator('[data-action="check-question"]').click()
  await page.locator('[data-action="next-q"]').click()
  expect(await progress(page)).toContain('1/')

  await page.reload()
  await page.waitForSelector('#practice-stage .card')
  expect(await progress(page)).toContain('1/')
  await expect(page.locator('#practice-count')).toContainText('Câu 2/')
  await expect(page.locator('#toast-root')).toContainText('Đã mở lại bài đang làm dở')
  await page.locator('[data-action="prev-q"]').click()
  await expect(page.locator(`input[name="q_${qid}"][value="B"]`)).toBeChecked()

  await page.locator('[data-action="finish-practice"]').first().click()
  await page.locator('[data-action="confirm-finish-practice"]').click()
  await page.waitForFunction(() => location.hash.startsWith('#/result/'))
  expect(await page.evaluate(() => localStorage.getItem('labluyen_practice_guest'))).toBeNull()
  expect(await page.evaluate(() => window.LabApp.Store.list().length)).toBe(1)
  expect(errors).toEqual([])
})

test('đóng tab rồi mở lại: trang chủ có nút Tiếp tục; "Làm lại tất cả" thì bỏ bản lưu', async ({ page, context }) => {
  await openApp(page, '#/bank')
  await startPractice(page)
  const qid = await page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, 'A')
  await page.close()
  const again = await context.newPage()
  await openApp(again, '#/')
  const link = again.locator('a[href="#/practice/resume"]')
  await expect(link).toContainText('Tiếp tục luyện tập', { timeout: 10000 })
  await link.click()
  await expect(again.locator(`input[name="q_${qid}"][value="A"]`)).toBeChecked()
  await again.locator('[data-action="reset-practice"]').click()
  expect(await again.evaluate(() => localStorage.getItem('labluyen_practice_guest'))).toBeNull()
})

test('luyện từ sổ tay lỗi sai: có URL tiếp tục, tải lại không mất bài', async ({ page, errors }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 1, count: 4, wrong: 2 })
  await page.evaluate(() => { location.hash = '#/mistakes' }); await settle(page)
  await page.locator('[data-p7m="practice-filtered"]').first().click()
  await page.waitForSelector('#practice-stage .opt')
  const qid = await page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, 'C')
  expect(await page.evaluate(() => location.hash)).toBe('#/practice/resume')
  await page.reload()
  await expect(page.locator(`input[name="q_${qid}"][value="C"]`)).toBeChecked()
  expect(errors).toEqual([])
})

test('không có bài dở: #/practice/resume báo rõ, không lỗi JS', async ({ page, errors }) => {
  await openApp(page, '#/practice/resume')
  await expect(page.locator('#view')).toContainText('Không còn bài luyện tập nào')
  expect(errors).toEqual([])
})

for (const theme of ['light', 'dark']) {
  test(`màn luyện tập ở 390px · ${theme}: không vi phạm axe`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page, '#/bank', { theme })
    await startPractice(page)
    await page.waitForTimeout(400)
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
}

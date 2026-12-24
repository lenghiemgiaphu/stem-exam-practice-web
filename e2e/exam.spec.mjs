// Phòng thi: thanh trên, đánh dấu câu, hộp nộp bài, vạch chia đoạn văn | câu hỏi.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle } from './fixtures.mjs'

const AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const MATH = 'exam_mat_mock_01'
const ENGLISH = 'exam_eng_mock_01'

/** Mở đề qua đúng giao diện: hộp cài đặt → Bắt đầu làm bài. */
async function startExam(page, examId, opts) {
  await openApp(page, '#/exams', opts)
  await settle(page)
  await page.locator(`[data-action="open-exam-settings"][data-exam="${examId}"]`).first().click()
  await page.locator('[data-action="start-exam"]').click()
  await expect(page.locator('#exam-questions .question-card').first()).toBeVisible()
}
const dots = (page) => page.locator('[data-nav-q]:visible')
/** Quét sau khi hiệu ứng mở hộp thoại chạy xong: giữa chừng chữ còn mờ nên tương phản đo được chưa đúng. */
const axe = async (page) => {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished)))
  return (await new AxeBuilder({ page }).withTags(AXE).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)
}

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`phòng thi ${width}px · ${theme}: thanh trên một hàng, không tràn ngang, không vi phạm axe`, async ({ page, errors }) => {
      await page.setViewportSize({ width, height: 800 })
      await startExam(page, ENGLISH, { theme })
      const header = page.locator('.exam-header')
      await expect(page.locator('.fx-dock')).toHaveCount(1) // fx-p5.js đã dời dải số câu xuống đáy
      expect((await header.boundingBox()).height).toBeLessThanOrEqual(76)
      const boxes = await header.locator('button:visible, .timer-pill, #progress-text').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, t: e.textContent.trim() } }))
      boxes.sort((a, b) => a.l - b.l)
      boxes.forEach((b, i) => {
        expect(b.l, b.t).toBeGreaterThanOrEqual(0)
        expect(b.r, b.t).toBeLessThanOrEqual(width)
        expect(b.h, `"${b.t}" xuống dòng`).toBeLessThanOrEqual(46)
        if (i) expect(b.l, `"${b.t}" đè lên nút bên trái`).toBeGreaterThanOrEqual(boxes[i - 1].r - 0.5)
      })
      await expect(page.locator('#progress-text')).toHaveText('0/20')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      await page.locator('.q-flag').first().click()
      expect(await axe(page)).toEqual([])
      await page.locator('[data-action="submit-exam"]').first().click()
      expect(await axe(page)).toEqual([])
      expect(errors).toEqual([])
    })
  }
}

test('đánh dấu câu: hiện ở bảng số câu, còn nguyên sau khi tải lại, hộp nộp bài dẫn về đúng câu', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await startExam(page, MATH)
  const flag = page.getByRole('button', { name: 'Đánh dấu câu 3 để xem lại' })
  await flag.click()
  await expect(flag).toHaveAttribute('aria-pressed', 'true')
  await expect(dots(page).nth(2)).toHaveAccessibleName('Đến câu 3, chưa làm, đã đánh dấu')
  await page.locator('#exam-questions .question-card').nth(2).locator('.opt').first().click()
  await expect(dots(page).nth(2)).toHaveAccessibleName('Đến câu 3, đã làm, đã đánh dấu')

  await page.reload()
  await expect(page.getByRole('button', { name: 'Đánh dấu câu 3 để xem lại' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#progress-text')).toHaveText('1/23')

  await page.locator('[data-action="submit-exam"]').first().click()
  const dialog = page.locator('.modal-panel')
  await expect(dialog.getByRole('heading', { name: 'Câu chưa trả lời: 22' })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Câu đã đánh dấu: 1' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Đến câu 3', exact: true })).toHaveCount(1) // đã trả lời nên chỉ nằm ở nhóm đánh dấu
  await dialog.getByRole('button', { name: 'Đến câu 9', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  const ninth = page.locator('#exam-questions .question-card').nth(8)
  await expect(ninth).toBeInViewport()
  await expect(ninth).toBeFocused()

  await page.getByRole('button', { name: 'Đánh dấu câu 3 để xem lại' }).click()
  await page.locator('[data-action="submit-exam"]').first().click()
  await expect(dialog.getByRole('heading', { name: /Câu đã đánh dấu/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Nộp bài' }).click()
  await page.waitForURL(/#\/result\//)
  expect(errors).toEqual([])
})

test('chế độ tập trung: phím F đánh dấu câu đang xem', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await startExam(page, MATH)
  await page.locator('[data-fx="focus"]').click()
  await page.keyboard.press('f')
  await expect(page.locator('.q-flag').first()).toHaveAttribute('aria-pressed', 'true')
})

test('vạch chia đoạn văn | câu hỏi: kéo, bàn phím, nhớ tỉ lệ, bấm đúp về mặc định', async ({ page, errors }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await startExam(page, ENGLISH)
  const group = page.locator('.passage-group').first()
  await group.scrollIntoViewIfNeeded()
  const bar = group.getByRole('separator', { name: 'Độ rộng đoạn văn' })
  const share = () => group.locator('.passage-layout').evaluate((l) => { const p = l.querySelector('.passage-pane').offsetWidth, q = l.querySelector('.passage-questions').offsetWidth; return Math.round((p / (p + q)) * 100) })
  await expect(bar).toHaveAttribute('aria-valuenow', '52')
  expect(await share()).toBe(52)

  const layout = await group.locator('.passage-layout').boundingBox()
  const b = await bar.boundingBox()
  const y = Math.max(b.y, 120) + 40
  await page.mouse.move(b.x + b.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(layout.x + layout.width * 0.4, y, { steps: 6 })
  await page.mouse.up()
  await expect(bar).toHaveAttribute('aria-valuenow', '40')
  expect(await share()).toBe(40)

  await page.keyboard.press('ArrowRight')
  await expect(bar).toHaveAttribute('aria-valuenow', '42')
  await page.keyboard.press('End')
  await expect(bar).toHaveAttribute('aria-valuenow', '70') // không kéo quá mức làm cột kia quá hẹp
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await page.reload()
  await expect(page.getByRole('separator').first()).toHaveAttribute('aria-valuenow', '70')
  await page.getByRole('separator').first().dblclick({ position: { x: 14, y: 60 } })
  await expect(page.getByRole('separator').first()).toHaveAttribute('aria-valuenow', '52')
  expect(errors).toEqual([])
})

test('dưới 1200px đoạn văn nằm trên câu hỏi và không có vạch chia', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await startExam(page, ENGLISH)
  await expect(page.locator('.split-bar').first()).toBeHidden()
  const group = page.locator('.passage-group').first()
  const pane = await group.locator('.passage-pane').boundingBox()
  const questions = await group.locator('.passage-questions').boundingBox()
  expect(questions.y).toBeGreaterThanOrEqual(pane.y + pane.height)
})

test('luyện tập câu có đoạn văn trên màn hình rộng: đoạn văn và câu hỏi nằm cạnh nhau', async ({ page, errors }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openApp(page, '#/bank')
  await page.evaluate(() => {
    const list = questionBank.filter((q) => q.passageId).slice(0, 2)
    window.LabApp.startPracticeSession({ list, meta: { subject: list[0].subject }, heading: 'E2E' })
  })
  const pane = page.locator('#practice-stage .passage-pane')
  await expect(pane).toBeVisible()
  const a = await pane.boundingBox()
  const b = await page.locator('#practice-stage .passage-questions').boundingBox()
  expect(b.x).toBeGreaterThan(a.x + a.width)
  await expect(page.locator('#practice-stage .opt').last()).toBeInViewport()
  expect(await axe(page)).toEqual([])
  expect(errors).toEqual([])
})

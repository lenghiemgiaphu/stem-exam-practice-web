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

for (const theme of ['light', 'dark']) {
  test(`đề Toán đủ bốn dạng câu · ${theme}: không vi phạm axe`, async ({ page }) => {
    await startExam(page, MATH, { theme })
    expect(await axe(page)).toEqual([])
  })
}

test('đề 90 phút ở 360px: đồng hồ có cả giờ vẫn không đè lên số câu đã làm', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await startExam(page, MATH)
  await expect(page.locator('#timer')).toHaveText(/^1:\d\d:\d\d$/)
  await expect(page.locator('[data-fx="pop"]').first()).toBeVisible()
  const progress = await page.locator('#progress-text').boundingBox()
  const tool = await page.locator('[data-fx="pop"]').first().boundingBox()
  expect(progress.x + progress.width).toBeLessThanOrEqual(tool.x)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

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
  // Đo cả hai khối trong cùng một khung hình: đo hai lần thì phông chữ về giữa chừng làm trang dịch vài chục px.
  const gap = await group.evaluate((g) => g.querySelector('.passage-questions').getBoundingClientRect().top - g.querySelector('.passage-pane').getBoundingClientRect().bottom)
  expect(gap).toBeGreaterThan(-0.01) // Firefox làm tròn toạ độ tới phần nghìn px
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

/* ---------- Bài thi chưa nộp: đóng tab, hết giờ, hai tab ---------- */
const SLOT = 'labluyen_exam_guest'
const slot = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SLOT)
const card = (page, n) => page.locator('#exam-questions .question-card').nth(n - 1)
const pick = (page, n) => card(page, n).locator('.opt').first().click()
const attempts = (page) => page.evaluate(() => window.LabApp.Store.list().length)
/** Dời giờ kết thúc của bản lưu về quá khứ, như thể người học quay lại muộn. */
const expire = (page) => page.evaluate((k) => {
  const s = JSON.parse(localStorage.getItem(k))
  s.startedAt -= s.durationSec * 1000 + 60000
  s.endsAt = Date.now() - 60000
  localStorage.setItem(k, JSON.stringify(s))
}, SLOT)
async function closeAndReopen(page, context, hash = '#/') {
  await page.close()
  const again = await context.newPage()
  await openApp(again, hash)
  await settle(again)
  return again
}

test('đóng tab giữa bài thi: mở lại còn nguyên câu trả lời, câu đánh dấu và giờ kết thúc', async ({ page, context }) => {
  await startExam(page, MATH)
  await pick(page, 1)
  await pick(page, 2)
  await page.getByRole('button', { name: 'Đánh dấu câu 4 để xem lại' }).click()
  const { endsAt } = await slot(page)

  const again = await closeAndReopen(page, context)
  const task = again.locator('#p7-exam')
  await expect(task).toContainText('Đã làm 2/23 câu, còn khoảng', { timeout: 10000 })
  await task.getByRole('link', { name: 'Tiếp tục làm bài' }).click()
  await expect(again.locator('#progress-text')).toHaveText('2/23')
  await expect(card(again, 1).locator('input').first()).toBeChecked()
  await expect(again.getByRole('button', { name: 'Đánh dấu câu 4 để xem lại' })).toHaveAttribute('aria-pressed', 'true')
  expect((await slot(again)).endsAt).toBe(endsAt) // đồng hồ không dừng và không chạy lại từ đầu

  await again.locator('.exam-header [data-action="submit-exam"]').click()
  await again.locator('[data-action="confirm-submit"]').click()
  await again.waitForFunction(() => location.hash.startsWith('#/result/'))
  expect(await slot(again)).toBeNull()
  expect(await attempts(again)).toBe(1)
})

test('quay lại sau khi hết giờ: nộp được phần đã làm, hoặc bỏ bài sau khi xác nhận', async ({ page, context }) => {
  await startExam(page, MATH)
  await pick(page, 1)
  await expire(page)
  const again = await closeAndReopen(page, context, '#/exams')
  const banner = again.locator('#exam-resume')
  await expect(banner).toContainText('Đã làm 1/23 câu, chưa nộp')
  await banner.getByRole('button', { name: 'Bỏ bài này' }).click()
  await expect(again.getByRole('heading', { name: 'Bỏ bài thi này?' })).toBeVisible()
  expect(await axe(again)).toEqual([])
  await again.getByRole('button', { name: 'Giữ lại' }).click()
  await banner.getByRole('link', { name: 'Nộp phần đã làm' }).click()
  await again.waitForFunction(() => location.hash.startsWith('#/result/'))
  expect(await attempts(again)).toBe(1)
  expect(await slot(again)).toBeNull()

  await startExam(again, MATH)
  await pick(again, 1)
  await expire(again)
  const third = await closeAndReopen(again, context, '#/exams')
  await third.getByRole('button', { name: 'Bỏ bài này' }).click()
  await third.getByRole('button', { name: 'Bỏ bài', exact: true }).click()
  await expect(third.locator('#exam-resume')).toHaveCount(0)
  expect(await slot(third)).toBeNull()
  expect(await attempts(third)).toBe(1)
})

test('hết giờ mà chưa trả lời câu nào: bản lưu tự bỏ, không nhắc', async ({ page, context }) => {
  await startExam(page, MATH)
  await expire(page)
  const again = await closeAndReopen(page, context, '#/exams')
  await expect(again.locator('#exam-resume')).toHaveCount(0)
  expect(await slot(again)).toBeNull()
})

test('mở cùng một bài ở hai tab: chỉ một tab được làm tiếp, không nộp hai lần', async ({ page, context, errors }) => {
  await startExam(page, MATH)
  await pick(page, 1)
  const other = await context.newPage()
  await openApp(other, '#/take')
  await expect(other.locator('#progress-text')).toHaveText('1/23')
  await expect(page.getByRole('heading', { name: 'Bài thi đang mở ở tab khác' })).toBeFocused()
  await expect(page.locator('#site-header')).toBeVisible()
  expect(await axe(page)).toEqual([])

  await pick(other, 2)
  await page.getByRole('button', { name: 'Làm tiếp ở tab này' }).click()
  await expect(page.locator('#progress-text')).toHaveText('2/23')
  await expect(other.getByRole('heading', { name: 'Bài thi đang mở ở tab khác' })).toBeVisible()

  await page.locator('.exam-header [data-action="submit-exam"]').click()
  await page.locator('[data-action="confirm-submit"]').click()
  await page.waitForFunction(() => location.hash.startsWith('#/result/'))
  await other.getByRole('button', { name: 'Làm tiếp ở tab này' }).click()
  await other.waitForFunction(() => location.hash === '#/exams')
  await expect(other.locator('#exam-resume')).toHaveCount(0)
  expect(await attempts(other)).toBe(1)
  expect(errors).toEqual([])
})

test('nộp bài ở tab khác trong lúc tab này đang ở phòng thi: tab này về trang Đề thi', async ({ page, context }) => {
  await startExam(page, MATH)
  await pick(page, 1)
  const other = await context.newPage()
  await openApp(other, '#/exams')
  await other.evaluate((k) => localStorage.removeItem(k), SLOT)
  await page.waitForFunction(() => location.hash === '#/exams')
  await expect(page.locator('#toast-root')).toContainText('nộp hoặc hủy ở tab khác')
  await expect(page.locator('#exam-resume')).toHaveCount(0)
  await page.reload()
  await settle(page)
  await expect(page.locator('#exam-resume')).toHaveCount(0)
})

test('rời phòng thi giữ bài, hủy bài thì xóa; bắt đầu đề khác có cảnh báo', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await startExam(page, MATH)
  await pick(page, 1)
  await page.locator('[data-action="exit-exam"]').click()
  expect(await axe(page)).toEqual([])
  await page.getByRole('button', { name: 'Rời đi' }).click()
  await expect(page.locator('#exam-resume')).toContainText('Đã làm 1/23 câu')
  await page.locator(`[data-action="open-exam-settings"][data-exam="${ENGLISH}"]`).first().click()
  await expect(page.locator('#exam-replace')).toContainText('chưa nộp')
  expect(await axe(page)).toEqual([])
  await page.keyboard.press('Escape')

  await page.locator('#exam-resume a').click()
  await expect(page.locator('#progress-text')).toHaveText('1/23')
  await page.locator('[data-action="exit-exam"]').click()
  await page.getByRole('button', { name: 'Hủy bài làm' }).click()
  await page.waitForFunction(() => location.hash === '#/exams')
  await expect(page.locator('#exam-resume')).toHaveCount(0)
  expect(await slot(page)).toBeNull()
})

test('bộ nhớ trên máy bị chặn: vẫn làm và nộp bài được, tải lại trong cùng tab không mất', async ({ page, errors }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('labluyen_exam_')) throw new DOMException('đầy', 'QuotaExceededError')
      return set.call(this, k, v)
    }
  })
  await startExam(page, MATH)
  await pick(page, 1)
  await page.reload()
  await expect(page.locator('#progress-text')).toHaveText('1/23')
  await page.locator('.exam-header [data-action="submit-exam"]').click()
  await page.locator('[data-action="confirm-submit"]').click()
  await page.waitForFunction(() => location.hash.startsWith('#/result/'))
  expect(errors).toEqual([])
})

test('đăng nhập giữa bài: bài của khách chuyển sang tài khoản; đăng xuất thì ở lại với tài khoản', async ({ page }) => {
  // Giả lập Auth ngay trong trang (không gọi Firebase): đổi Auth.user rồi phát sự kiện như auth.js.
  await page.addInitScript(() => {
    let real
    const fns = []
    window.__signIn = (uid) => { window.__uid = uid; fns.forEach((f) => f()) }
    window.__hookAuth = (A) => { real = A; const on = A.onChange; A.onChange = (f) => { fns.push(f); on(f) }; Object.defineProperty(A, 'user', { get: () => (window.__uid ? { uid: window.__uid, name: 'Bạn thử' } : null) }); return real }
  })
  await page.route('**/auth.js*', async (r) => {
    const res = await r.fetch()
    await r.fulfill({ response: res, body: `${await res.text()}\n;window.__hookAuth(Auth);` })
  })
  await startExam(page, MATH)
  await pick(page, 1)
  await page.evaluate(() => window.__signIn('u1'))
  const keys = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('labluyen_exam_')))
  expect(await keys()).toEqual(['labluyen_exam_u1'])
  await expect(page.locator('#progress-text')).toHaveText('1/23') // không bị đá khỏi phòng thi

  await page.locator('[data-action="exit-exam"]').click()
  await page.getByRole('button', { name: 'Rời đi' }).click()
  await expect(page.locator('#exam-resume')).toBeVisible()
  await page.evaluate(() => window.__signIn(''))
  await expect(page.locator('#exam-resume')).toHaveCount(0) // khách dùng chung máy không thấy bài của tài khoản
  expect(await keys()).toEqual(['labluyen_exam_u1'])
  await page.evaluate(() => window.__signIn('u1'))
  await expect(page.locator('#exam-resume')).toContainText('Đã làm 1/23 câu')
})

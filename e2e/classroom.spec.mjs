// Đấu trực tiếp, Kế hoạch học, Trình tạo đề: bố cục, lịch theo ngày, thử tính điểm, các màn trong phòng đấu (API giả).
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, seedHistory, clickChoice } from './fixtures.mjs'

const go = async (page, hash) => {
  await page.evaluate((h) => { location.hash = h }, hash)
  await settle(page)
}
const axe = async (page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)
const check = async (page, name) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name}: tràn ngang`).toBeLessThanOrEqual(0)
  expect(await axe(page), name).toEqual([])
}
const makePlan = async (page, mode = '14') => {
  await go(page, '#/plan')
  await clickChoice(page, 'mode', mode)
  await clickChoice(page, 'minutes', '45')
  await page.getByRole('button', { name: 'Tạo kế hoạch' }).click()
  await expect(page.locator('.p7pl-tasks')).toBeVisible()
}

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`ba trang · ${width}px · ${theme}: không tràn ngang, không vi phạm axe`, async ({ page, errors }) => {
      test.setTimeout(90_000)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 800 })
      await openApp(page, '#/live', { theme })
      await settle(page)
      await check(page, 'live')
      await go(page, '#/live/host')
      await check(page, 'host 1')
      await page.locator('[data-live=step-next]').click()
      await page.locator('.ar-adv summary').click()
      await check(page, 'host 2')
      await page.locator('[data-live=step-next]').click()
      await check(page, 'host 3')
      await go(page, '#/builder')
      await clickChoice(page, 'template', 'thpt')
      await check(page, 'builder 1')
      await page.locator('[data-b=next]').click()
      await page.locator('.bd-tools summary').click()
      await check(page, 'builder 2')
      await page.locator('[data-b=next]').click()
      await check(page, 'builder 3')
      await page.locator('[data-b=next]').click()
      await check(page, 'builder đã lưu')
      await seedHistory(page, { attempts: 2, count: 6, wrong: 4, subject: 'Physics' })
      await go(page, '#/plan')
      await expect(page.locator('#p7pl-prev .p7pl-cell')).toHaveCount(14)
      await check(page, 'plan trống')
      await makePlan(page, '30')
      await expect(page.locator('button.p7pl-cell')).toHaveCount(30)
      await page.locator('.p7pl-tips summary').click()
      await check(page, 'plan')
      await page.locator('[data-p7pl=regen]').click()
      await expect(page.locator('#p7pl-prev .p7pl-cell')).toHaveCount(30)
      await check(page, 'plan tạo lại')
      expect(errors).toEqual([])
    })
  }
}

test('Đấu trực tiếp: kéo thanh thử điểm ra đúng số điểm, bằng bàn phím cũng được', async ({ page }) => {
  await openApp(page, '#/live')
  const out = page.locator('#ar-try-out')
  await page.locator('#ar-try-sec').fill('5')
  await page.locator('#ar-try-run').fill('3')
  await expect(out).toContainText('875 nhờ tốc độ, 150 nhờ chuỗi đúng')
  await expect(out.locator('b')).toHaveText('1.025')
  await page.locator('#ar-try-sec').press('End')
  await page.locator('#ar-try-run').press('Home')
  await expect(out.locator('b')).toHaveText('500')
  await expect(page.locator('#ar-try-bars i')).toHaveCount(21)
})

test('Kế hoạch: xem trước đổi theo lựa chọn và khớp với kế hoạch được tạo', async ({ page }) => {
  await openApp(page, '#/about')
  await seedHistory(page, { attempts: 2, count: 6, wrong: 4, subject: 'Physics' })
  await go(page, '#/plan')
  await clickChoice(page, 'mode', '7')
  await expect(page.locator('#p7pl-prev .p7pl-cell')).toHaveCount(7)
  await clickChoice(page, 'minutes', '60')
  await expect(page.locator('#p7pl-prev')).toContainText(/7 ngày, \d+ việc/)
  await settle(page)
  const promised = await page.locator('#p7pl-prev .p7pl-cell i').count()
  await page.getByRole('button', { name: 'Tạo kế hoạch' }).click()
  await expect(page.locator('button.p7pl-cell')).toHaveCount(7)
  expect(await page.locator('button.p7pl-cell i').count()).toBe(promised)
  await expect(page.locator('#p7pl-day-t')).toContainText('Hôm nay')
  await expect(page.locator('#p7pl-day-t')).toBeFocused()
})

test('Kế hoạch: chọn ngày, đánh dấu, dời và bỏ việc đều cập nhật lịch và được lưu', async ({ page, errors }) => {
  await openApp(page, '#/about')
  await seedHistory(page, { attempts: 2, count: 6, wrong: 4, subject: 'Physics' })
  await makePlan(page)
  const saved = () => page.evaluate(() => window.LabPlan.load().days.map((d) => d.tasks.length))
  const second = page.locator('button.p7pl-cell').nth(1)
  await second.focus()
  await page.keyboard.press('Enter')
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(second).toBeFocused()
  await expect(page.locator('#p7pl-day-t')).not.toContainText('Hôm nay')
  const n = await saved()
  await expect(page.locator('.p7pl-task')).toHaveCount(n[1])
  await page.locator('.p7pl-task input').first().check({ force: true })
  await expect(second.locator('i[data-s=ok]')).toHaveCount(1)
  await expect(second).toHaveAttribute('aria-label', /xong 1$/)
  await page.locator('.p7pl-task input').first().uncheck({ force: true })
  await page.locator('[data-p7pl=move]').first().click()
  let now = await saved()
  expect([now[1], now[2]]).toEqual([n[1] - 1, n[2] + 1])
  await page.locator('button.p7pl-cell').nth(2).click()
  await page.locator('[data-p7pl=drop]').first().click()
  now = await saved()
  expect(now[2]).toBe(n[2])
  expect(errors).toEqual([])
})

test('Kế hoạch: tạo lại chỉ thay kế hoạch cũ khi bấm nút, hủy thì giữ nguyên', async ({ page }) => {
  await openApp(page, '#/about')
  await seedHistory(page, { attempts: 1, count: 6, wrong: 3, subject: 'Physics' })
  await makePlan(page)
  await page.locator('[data-p7pl=regen]').click()
  await clickChoice(page, 'mode', '7')
  await page.locator('[data-p7pl=cancel-form]').click()
  await expect(page.locator('#p7pl-form')).toHaveCount(0)
  expect(await page.evaluate(() => window.LabPlan.load().days.length)).toBe(14)
})

test('Trình tạo đề: hình dáng đề khớp số câu, đáp án một mã đề đủ câu, nhiều mã đề là bảng', async ({ page }) => {
  await openApp(page, '#/builder')
  await settle(page)
  await clickChoice(page, 'subject', 'Physics')
  await clickChoice(page, 'template', 'thpt')
  const total = await page.locator('.bd-strip i').count()
  await page.locator('[data-b=next]').click()
  await expect(page.locator('#p7b-picked-list li')).toHaveCount(total)
  await page.locator('[data-b=next]').click()
  await expect(page.locator('.bd-strip i')).toHaveCount(total)
  await page.locator('[data-b=next]').click()
  await expect(page.locator('.bd-key li')).toHaveCount(total)
  await page.locator('[data-b=edit]').click()
  await page.locator('[data-b=next]').click()
  await page.locator('[data-b=shuffleOn]').check()
  await page.locator('#p7b-ver').selectOption('3')
  await page.locator('[data-b=next]').click()
  await expect(page.locator('.p7-key thead th')).toHaveCount(4)
})

/* Phòng đấu thật cần Redis; ở đây trả trạng thái giả đúng dạng của /api/live để kiểm tra từng màn. */
const now = () => Date.now()
const Q = { text: 'Hai cộng hai bằng mấy?', options: { A: '3', B: '4', C: '5', D: '6' }, kind: 'choice' }
const board = [{ rank: 1, name: 'Bình', score: 914, streak: 2, gained: 914, me: false }, { rank: 2, name: 'An', score: 800, streak: 0, gained: 0, me: true }, { rank: 3, name: 'Chi', score: 0, streak: 0, gained: 0, me: false }]
const state = (phase, isHost, extra = {}) => ({
  code: '123456', title: 'Kiểm tra 15 phút', subject: 'Toán', total: 5, timeSec: 20, qIndex: 0, serverNow: now(), startedAt: now(), deadline: now() + 20000,
  playerCount: 3, answeredCount: 1, version: phase, options: { teams: 0, powerups: true, reactions: true }, phase, isHost, names: ['An', 'Bình', 'Chi'], leaderboard: board, reactions: [], reactionsAt: now(),
  question: phase === 'reveal' ? { ...Q, correct: 'B', explanation: 'Phép cộng.', counts: { A: 1, B: 2, C: 0, D: 0 } } : Q,
  ...(isHost ? {} : { me: { name: 'An', score: 800, rank: 2, correct: 1, streak: 0, answered: false, choice: null, gained: 0, wasCorrect: false, totalMs: 0, used: {}, armed: {}, hidden: [] } }), ...extra,
})
for (const role of ['host', 'play']) {
  for (const theme of ['light', 'dark']) {
    test(`phòng đấu · ${role} · ${theme}: bốn màn không tràn ngang, không vi phạm axe`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(role === 'host' ? { width: 1280, height: 800 } : { width: 360, height: 740 })
      let phase = 'lobby'
      await page.route('**/api/live**', (r) => r.fulfill({ json: state(phase, role === 'host') }))
      await openApp(page, '#/about', { theme })
      await page.evaluate(() => { sessionStorage.setItem('labluyen_live_host_123456', 't'); localStorage.setItem('labluyen_live_pid_123456', 'p') })
      for (phase of ['lobby', 'question', 'reveal', 'finished']) {
        await go(page, '#/about')
        await go(page, `#/live/${role === 'host' ? 'room' : 'play'}/123456`)
        await expect(page.locator(`.ar--${phase}`)).toBeVisible()
        await page.waitForTimeout(phase === 'finished' ? 900 : 300)
        await check(page, `${role} ${phase}`)
      }
      const h = await page.locator('.ar-pod-col').evaluateAll((l) => l.map((x) => x.offsetHeight))
      expect(h[1], 'bục nhất phải cao hơn hẳn bục nhì, nhì cao hơn ba').toBeGreaterThan(h[0] * 1.2)
      expect(h[0]).toBeGreaterThan(h[2] * 1.2)
    })
  }
}

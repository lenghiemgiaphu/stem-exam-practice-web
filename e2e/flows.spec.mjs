// Luồng nghiệp vụ chính (mục A.5 của bàn giao P8) — chạy trên bản build thật.
import { test, expect, openApp, settle, seedHistory, clickChoice } from './fixtures.mjs'
import fs from 'node:fs'

test.use({ viewport: { width: 1280, height: 900 } })
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h }, hash); await settle(page) }

test('Hôm nay: sau khi có lịch sử, bảng "Hôm nay" hiện đúng tiến độ mục tiêu ngày', async ({ page, errors }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 1, count: 6, wrong: 2 })
  await page.reload()
  await settle(page)
  await expect(page.locator('#p7-today-title')).toBeVisible({ timeout: 10000 })
  await expect(page.locator('#view')).toContainText(/6\s*\/\s*20/)
  expect(errors).toEqual([])
})

test('Sổ tay lỗi sai: đếm đúng câu sai; làm đúng 2 lần liên tiếp thì "đã thuộc"', async ({ page, errors }) => {
  await openApp(page, '#/')
  const [a] = await seedHistory(page, { attempts: 1, count: 6, wrong: 3 })
  await go(page, '#/mistakes')
  await expect(page.locator('#p7m-tab-all')).toContainText('(3)')
  // hai lần làm đúng liên tiếp đúng 3 câu đã sai
  await page.evaluate((wrongIds) => {
    for (let i = 0; i < 2; i++) {
      const answers = {}
      wrongIds.forEach((id) => { answers[id] = questionBank.find((q) => q.id === id).correctAnswer })
      window.LabApp.Store.add({ id: `e2e_fix_${i}`, type: 'practice', title: 'Sửa lỗi', createdAt: Date.now() + (i + 1) * 1000, durationSec: 0, spentSec: 10, times: {}, questionIds: wrongIds, answers, total: wrongIds.length, correct: wrongIds.length, score: 10, accuracy: 1 })
    }
  }, a.wrongIds)
  await go(page, '#/')
  await go(page, '#/mistakes')
  const status = page.locator('select').filter({ has: page.locator('option', { hasText: 'Đã thuộc' }) }).first()
  await status.selectOption({ label: 'Đã thuộc' })
  await expect(page.locator('[data-p7m=toggle-done]')).toHaveCount(3)
  await status.selectOption({ label: 'Chưa thuộc' })
  await expect(page.locator('[data-p7m=toggle-done]')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Trình tạo đề: tạo đề nhiều mã, lưu, xuất hiện ở "Đề của tôi", liên kết chia sẻ hợp lệ', async ({ page, errors }) => {
  await openApp(page, '#/builder')
  await settle(page)
  await clickChoice(page, 'subject', 'Physics')
  await clickChoice(page, 'template', 'free')
  await page.locator('[data-b=next]').click()
  await settle(page)
  const counts = { multiple_choice: 6, true_false: 2, short_answer: 2 }
  for (const [t, n] of Object.entries(counts)) await page.locator(`[data-b=count][data-type=${t}]`).fill(String(n))
  await page.locator('[data-b=random]').click()
  await expect(page.locator('#p7b-picked-list')).toContainText(/\S/)
  await page.locator('[data-b=next]').click()
  await settle(page)
  await page.locator('[data-b=title]').fill('Đề E2E 4 mã')
  const shuffle = page.locator('[data-b=shuffleOn]')
  if (!(await shuffle.isChecked())) await shuffle.check()
  await page.locator('#p7b-ver').selectOption('4')
  await page.locator('[data-b=next]').click() // "Lưu"
  await settle(page)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('labluyen_custom_exams_guest') || 'null'))
  expect(saved && saved.items.length).toBe(1)
  expect(saved.items[0].questions.length).toBe(10)
  await go(page, '#/exams')
  await expect(page.locator('#view')).toContainText('Đề E2E 4 mã')
  // Chấm: mọi câu trong đề đã lưu, trả lời đúng hết → 10 điểm
  const score = await page.evaluate((qids) => {
    const g = window.LabApp.gradeQuestion
    let total = 0
    qids.forEach((id) => {
      const q = window.LabApp.bankById.get(id)
      let ans
      if (q.type === 'multiple_choice' || q.type === 'short_answer') ans = q.correctAnswer
      else if (q.type === 'true_false') { ans = {}; q.statements.forEach((s, i) => { ans[i] = s.isTrue }) }
      const r = g(q, ans)
      total += r.fraction
    })
    return { total, n: qids.length }
  }, saved.items[0].questions)
  expect(score.total).toBeCloseTo(score.n, 5)
  expect(errors).toEqual([])
})

test('Sao lưu → xóa dữ liệu → nhập lại khôi phục lịch sử', async ({ page, errors }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 2, count: 5, wrong: 1 })
  await go(page, '#/profile')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-p7b=export]').click({ timeout: 15000 })])
  const file = await dl.path()
  const json = JSON.parse(fs.readFileSync(file, 'utf8'))
  expect(json.checksum || json.sha256 || json.sum || Object.keys(json).length).toBeTruthy()
  // xóa lịch sử
  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('labluyen_history_')).forEach((k) => localStorage.removeItem(k)) })
  await page.reload(); await settle(page)
  expect(await page.evaluate(() => window.LabApp.Store.list().length)).toBe(0)
  await go(page, '#/profile')
  await page.locator('[data-p7b=file]').setInputFiles(file)
  const apply = page.locator('[data-p7b=apply]').first()
  await expect(apply).toBeVisible({ timeout: 10000 })
  await apply.click()
  await page.waitForTimeout(500)
  await page.reload(); await settle(page)
  expect(await page.evaluate(() => window.LabApp.Store.list().length)).toBe(2)
  // tệp bị sửa 1 ký tự → bị từ chối, dữ liệu không đổi
  const tampered = file + '.bad.json'
  fs.writeFileSync(tampered, fs.readFileSync(file, 'utf8').replace(/"title":"E2E 1"/, '"title":"E2E X"'))
  await go(page, '#/profile')
  await page.locator('[data-p7b=file]').setInputFiles(tampered)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => window.LabApp.Store.list().length)).toBe(2)
  expect(errors).toEqual([])
})

test('Kế hoạch học: tạo kế hoạch 14 ngày có liên kết tới chuyên đề thật', async ({ page, errors }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 2, count: 6, wrong: 4, subject: 'Physics' })
  await go(page, '#/plan')
  await clickChoice(page, 'mode', '14')
  await clickChoice(page, 'minutes', '45')
  await page.getByRole('button', { name: 'Tạo kế hoạch' }).click()
  await expect(page.locator('#view a[href^="#/practice/"]').first()).toBeVisible({ timeout: 10000 })
  const bad = await page.evaluate(() => {
    const topics = new Set(questionBank.map((q) => `${q.subject}/${q.grade}/${q.topic}`))
    return [...document.querySelectorAll('#view a[href^="#/practice/"]')].map((a) => decodeURIComponent(a.getAttribute('href').replace('#/practice/', '').split('?')[0])).filter((p) => !topics.has(p))
  })
  expect(bad).toEqual([])
  expect(errors).toEqual([])
})

test('Máy tính trong Công cụ: 2^3^2 = 512 và -2^2 = -4', async ({ page, errors }) => {
  await openApp(page, '#/')
  const topic = await page.evaluate(() => questionBank.find((q) => q.subject === 'Physics' && q.grade === 11).topic)
  await page.evaluate((t) => { location.hash = `#/practice/Physics/11/${encodeURIComponent(t)}` }, topic)
  await settle(page)
  await page.getByRole('button', { name: /Công cụ/ }).first().click({ timeout: 15000 })
  const input = page.locator('#p7c-in')
  await expect(input).toBeVisible({ timeout: 10000 })
  const out = page.locator('#p7c-out')
  for (const [expr, want] of [['2^3^2', '512'], ['-2^2', '-4'], ['2,5*sin(30)+√9', '4,25']]) {
    await input.fill(expr)
    await input.press('Enter')
    await expect(out).toContainText(want)
  }
  await input.fill('1/0'); await input.press('Enter')
  await expect(out).not.toHaveText(/^\s*(0|Infinity|∞)\s*$/)
  expect(errors).toEqual([])
})

test.describe('Landing / chuyển hướng giữ hash và query', () => {
  test('/#/live/join/123456 → /index.html#/live/join/123456', async ({ page }) => {
    await page.goto('/#/live/join/123456')
    await page.waitForURL(/\/index\.html#\/live\/join\/123456$/)
  })
  test('/?ref=fb#/bank → /index.html?ref=fb#/bank', async ({ page }) => {
    await page.goto('/?ref=fb#/bank')
    await page.waitForURL(/\/index\.html\?ref=fb#\/bank$/)
  })
  test('landing không có hash hiển thị trang React (không chuyển hướng)', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('h1')).toBeVisible()
  })
})

test('Sổ tay → "Hỏi gia sư AI" gửi đáp án SAI gần nhất của người dùng (không còn "Chưa trả lời")', async ({ page, errors }) => {
  const sent = []
  await page.route('**/api/ai-explain', (route) => {
    sent.push(route.request().postData() || '')
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'ok', explanation: 'ok' }) })
  })
  await openApp(page, '#/')
  const [a] = await seedHistory(page, { attempts: 1, count: 4, wrong: 1 })
  const qid = a.wrongIds[0]
  const wrongLetter = await page.evaluate((id) => JSON.parse(localStorage.getItem('labluyen_history_guest')).find((x) => x.answers[id]).answers[id], qid)
  await go(page, '#/mistakes')
  await page.locator(`.p7-qcard[data-qid="${qid}"] summary`).click()
  await page.locator(`.p7-qcard[data-qid="${qid}"] [data-action="ask-ai"]`).click()
  await expect(page.locator('#chat-form')).toBeVisible()
  await page.locator('[data-action="chat-suggest"]').first().click()
  await expect.poll(() => sent.length, { timeout: 8000 }).toBeGreaterThan(0)
  expect(sent[0]).not.toContain('Chưa trả lời')
  expect(sent[0]).toContain(`${wrongLetter}.`)
  expect(errors).toEqual([])
})

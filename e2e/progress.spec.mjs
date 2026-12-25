// Trang kết quả, thống kê, lịch sử, thành tích: đọc được trên điện thoại, số liệu không gây hiểu nhầm.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, seedHistory, clickChoice } from './fixtures.mjs'

const axe = async (page) => {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished)))
  return (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)
}
const go = async (page, hash) => {
  await page.evaluate((h) => { location.hash = h }, hash)
  await settle(page)
}
async function openResult(page, seed, opts) {
  await openApp(page, '#/about', opts)
  const [a] = await seedHistory(page, seed)
  await go(page, `#/result/${a.id}`)
  await expect(page.locator('.rs-hero')).toBeVisible()
  return a
}

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`kết quả, thống kê, lịch sử, thành tích · ${width}px · ${theme}: không tràn ngang, không vi phạm axe`, async ({ page, errors }) => {
      await page.setViewportSize({ width, height: 800 })
      const a = await openResult(page, { attempts: 3, count: 7, wrong: 3 }, { theme })
      for (const hash of [`#/result/${a.id}`, '#/stats', '#/history', '#/profile']) {
        await go(page, hash)
        if (hash === '#/stats') await page.locator('.st-topic summary').first().click()
        if (hash === '#/profile') await page.locator('.pf-more summary').click()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0)
        expect(await axe(page), hash).toEqual([])
      }
      expect(errors).toEqual([])
    })
  }
}

test('ô câu hỏi khớp bài làm, bấm vào câu đúng thì mở được lời giải đang bị lọc ẩn', async ({ page }) => {
  const a = await openResult(page, { count: 6, wrong: 2 })
  await expect(page.locator('.rs-tile')).toHaveCount(6)
  await expect(page.locator('#review-list .question-card')).toHaveCount(2) // mặc định chỉ hiện câu chưa đúng
  const right = a.qids[5]
  await expect(page.locator(`#card-${right}`)).toHaveCount(0)
  await page.locator(`.rs-tile[data-q="${right}"]`).click()
  await expect(page.locator(`#card-${right}`)).toBeInViewport()
})

test('"Làm lại câu chưa đúng" mở đúng các câu đã sai và nộp được', async ({ page, errors }) => {
  const a = await openResult(page, { count: 6, wrong: 2 })
  await page.getByRole('button', { name: 'Làm lại 2 câu chưa đúng' }).click()
  await expect(page.locator('.rs-hero')).toHaveCount(0)
  await page.waitForSelector('#practice-stage input[type=radio]')
  const qid = await page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, await page.evaluate((id) => LabApp.bankById.get(id).correctAnswer, qid))
  await page.locator('[data-action="finish-practice"]').first().click()
  await page.locator('[data-action="confirm-finish-practice"]').click()
  await page.waitForFunction((id) => location.hash.startsWith('#/result/') && !location.hash.endsWith(id), a.id)
  const last = await page.evaluate(() => LabApp.Store.list().sort((x, y) => y.createdAt - x.createdAt)[0])
  expect([...last.questionIds].sort()).toEqual([...a.wrongIds].sort())
  expect(last.correct).toBe(1)
  await expect(page.locator('.rs-hero')).toBeVisible()
  expect(errors).toEqual([])
})

test('bài đúng hết: không mời làm lại câu sai', async ({ page }) => {
  await openResult(page, { count: 5, wrong: 0 })
  await expect(page.locator('.rs-score')).toContainText('10')
  await expect(page.locator('[data-action="retry-missed"]')).toHaveCount(0)
  await expect(page.locator('#review-list .question-card')).toHaveCount(5)
})

test('thống kê của người học: dưới 3 câu thì chưa kết luận, không dùng lời của giáo viên', async ({ page }) => {
  await openApp(page, '#/about')
  await page.evaluate(() => {
    const n = new Map()
    questionBank.filter((q) => q.type === 'multiple_choice').forEach((q) => { const k = `${q.subject}|${q.grade}|${q.topic}`; n.set(k, [...(n.get(k) || []), q]) })
    const groups = [...n.values()].filter((g) => g.length >= 4)
    const qs = [...groups[0].slice(0, 4), ...groups[1].slice(0, 2)] // chuyên đề 1: 4 câu, chuyên đề 2: 2 câu, đều sai
    const answers = Object.fromEntries(qs.map((q) => [q.id, Object.keys(q.options).find((k) => k !== q.correctAnswer)]))
    LabApp.Store.add({ id: 'low', type: 'practice', title: 'E2E', createdAt: Date.now(), questionIds: qs.map((q) => q.id), answers, total: 6, correct: 0, score: 0, accuracy: 0 })
  })
  await go(page, '#/stats')
  await expect(page.locator('.st-topic')).toHaveCount(2)
  await expect(page.locator('.st-topic').nth(0)).toContainText('Cần ôn lại')
  await expect(page.locator('.st-topic').nth(1)).toContainText('Chưa đủ dữ liệu')
  await expect(page.locator('.st-first li')).toHaveCount(1) // chỉ gợi ý chuyên đề đã đủ dữ liệu
  await expect(page.locator('#view')).not.toContainText('giảng lại')
})

test('thống kê lớp: điểm trung bình trong bảng nhiệt khớp với mục học sinh cần hỗ trợ', async ({ page }) => {
  await openApp(page, '#/stats')
  await settle(page)
  await page.locator('[data-mode="class"]').click()
  await page.locator('#stats-demo-cta').click()
  await expect(page.locator('.st-hm')).toBeVisible()
  const table = Object.fromEntries(await page.locator('.st-hm tbody tr').evaluateAll((trs) => trs.map((tr) => [tr.querySelector('th').textContent, tr.querySelector('.st-hm-avg').textContent])))
  const need = await page.locator('.st-need').evaluateAll((els) => els.map((e) => [e.querySelector('strong').textContent, e.querySelector('.st-need-pct').textContent.replace(/\D/g, '')]))
  expect(need.length).toBeGreaterThan(0)
  need.forEach(([name, v]) => expect(table[name], name).toBe(v))
})

test('chia sẻ ảnh kết quả: tạo được tệp PNG mang đúng điểm', async ({ page, errors }) => {
  await openResult(page, { count: 6, wrong: 3 })
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Chia sẻ ảnh kết quả' }).click()])
  expect(file.suggestedFilename()).toBe('labluyen-ket-qua-5.png')
  expect(errors).toEqual([])
})

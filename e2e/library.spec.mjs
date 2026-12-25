// Chuyên đề, đề thi, sổ tay lỗi sai, thẻ ghi nhớ: danh sách và ô vuông báo đúng việc đã làm.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, seedHistory } from './fixtures.mjs'

const go = async (page, hash) => {
  await page.evaluate((h) => { location.hash = h }, hash)
  await settle(page)
}
const axe = async (page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`chuyên đề, đề thi, sổ tay, thẻ · ${width}px · ${theme}: không tràn ngang, không vi phạm axe`, async ({ page, errors }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 800 })
      await openApp(page, '#/about', { theme })
      await seedHistory(page, { attempts: 3, count: 8, wrong: 3 })
      for (const hash of ['#/bank/Physics', '#/exams', '#/mistakes', '#/flashcards']) {
        await go(page, hash)
        for (const d of await page.locator('#view .ls-more > summary, #view .fl-set > summary').all()) await d.click()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0)
        expect(await axe(page), hash).toEqual([])
      }
      expect(errors).toEqual([])
    })
  }
}

test('ô của chuyên đề theo lần làm gần nhất, câu bỏ trống vẫn là "chưa làm"', async ({ page }) => {
  await openApp(page, '#/about')
  const topic = await page.evaluate(() => {
    const by = {}
    questionBank.filter((q) => q.type === 'multiple_choice').forEach((q) => { (by[`${q.subject}|${q.grade}|${q.topic}`] ||= []).push(q) })
    const qs = Object.values(by).find((g) => g.length >= 3).slice(0, 3)
    const wrong = (q) => Object.keys(q.options).find((k) => k !== q.correctAnswer)
    const add = (id, at, answers) => LabApp.Store.add({ id, type: 'practice', title: id, createdAt: at, questionIds: qs.map((q) => q.id), answers, total: 3, correct: 1, score: 3, accuracy: 33 })
    const now = Date.now()
    // bài mới thêm trước, bài cũ thêm sau: thứ tự lưu không được quyết định kết quả
    add('moi', now, { [qs[0].id]: qs[0].correctAnswer, [qs[1].id]: wrong(qs[1]) })
    add('cu', now - 9e7, { [qs[0].id]: wrong(qs[0]) })
    return qs[0]
  })
  await go(page, `#/bank/${topic.subject}`)
  const row = page.locator('.ls-row', { has: page.locator('h3', { hasText: new RegExp(`^${topic.topic}$`) }) }).first()
  await expect(row.locator('i[data-s="ok"]')).toHaveCount(1)
  await expect(row.locator('i[data-s="bad"]')).toHaveCount(1)
  await expect(row).toContainText('Đúng 1/')
  await expect(row.locator('.ls-go')).toHaveText('Luyện tiếp')
})

test('bấm vào tên chuyên đề hoặc tên đề cũng mở được bài; nút xuất đề không bị che', async ({ page }) => {
  await openApp(page, '#/bank')
  const name = page.locator('.ls-row h3').first()
  const box = await name.boundingBox()
  await page.mouse.click(box.x + 10, box.y + 8)
  await expect(page.locator('#modal-root [role="dialog"]')).toContainText(await name.textContent())
  await page.keyboard.press('Escape')
  await page.locator('.ls-row [data-bank-export="topic"]').first().click()
  await expect(page.locator('#modal-root [role="dialog"]')).toContainText(/Xuất/)
  await page.keyboard.press('Escape')
  await go(page, '#/exams')
  const exam = page.locator('.ex-row h2').first()
  const b = await exam.boundingBox()
  await page.mouse.click(b.x + 10, b.y + 8)
  await expect(page.locator('#modal-root [role="dialog"]')).toContainText('Cài đặt bài thi')
})

test('lọc mức độ trong phần gấp vẫn lọc đúng số ô', async ({ page }) => {
  await openApp(page, '#/bank/Physics')
  const all = await page.locator('#bank-results .ls-cells i').count()
  await page.locator('.ls-more > summary').click()
  await page.locator('[data-bank-level]').first().click()
  const some = await page.locator('#bank-results .ls-cells i').count()
  expect(some).toBeGreaterThan(0)
  expect(some).toBeLessThan(all)
})

test('sổ tay gom theo chuyên đề; "Luyện lại" chỉ mở câu của chuyên đề đó', async ({ page }) => {
  await openApp(page, '#/about')
  await seedHistory(page, { attempts: 3, count: 8, wrong: 4 })
  await go(page, '#/mistakes')
  const groups = page.locator('.mk-group')
  expect(await groups.count()).toBeGreaterThan(1)
  const first = groups.first()
  const n = await first.locator('.p7-qcard').count()
  await first.locator('[data-p7m="practice-topic"]').click()
  await page.waitForSelector('#practice-stage')
  await expect(page.locator('#practice-count')).toContainText(`/${n}`)
})

test('thẻ ghi nhớ chưa có thẻ: lật được thẻ mẫu, tạo thẻ từ câu sai', async ({ page }) => {
  await openApp(page, '#/about')
  await seedHistory(page, { attempts: 1, count: 6, wrong: 2 })
  await go(page, '#/flashcards')
  await page.locator('.fl-demo').click()
  await expect(page.locator('.fl-demo')).toContainText('cos x')
  await page.getByRole('button', { name: 'Tạo thẻ từ 2 câu chưa thuộc' }).click()
  await expect(page.locator('[data-c="start"]')).toContainText('2 thẻ')
  await expect(page.locator('.fl-demo')).toHaveCount(0)
})

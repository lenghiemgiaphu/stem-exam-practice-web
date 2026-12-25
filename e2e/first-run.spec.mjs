// P17 — lần đầu sử dụng: từ trang chủ tới câu đầu tiên, kết quả đầu tiên, các màn còn trống và trang báo lỗi.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, settle, openApp, seedHistory, clickChoice } from './fixtures.mjs'

const axe = async (page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`)
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const fresh = async (page, theme = 'light') => {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.goto('/index.html#/')
  await page.waitForSelector('.start-card .opt')
}
const topicOf = (page, min) => page.evaluate((n) => {
  const by = {}
  questionBank.forEach((q) => { const k = JSON.stringify([q.subject, q.grade, q.topic]); (by[k] ||= []).push(q) })
  const [k, ids] = Object.entries(by).find(([, v]) => v.filter((q) => q.type === 'multiple_choice').length >= n)
  const [subject, grade, topic] = JSON.parse(k)
  return { subject, grade, topic, ids: ids.map((q) => q.id), href: `#/practice/${subject}/${grade}/${encodeURIComponent(topic)}` }
}, min)

for (const width of [360, 768, 1280]) for (const theme of ['light', 'dark']) {
  test(`câu đầu tiên ${width}px ${theme}: đủ năm môn, không tràn ngang, axe sạch trước và sau khi trả lời`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 740 })
    await fresh(page, theme)
    await expect(page.locator('#view h1')).toHaveCount(1)
    const optBottom = await page.locator('.start-opts .opt').first().evaluate((e) => e.getBoundingClientRect().bottom)
    expect(optBottom, 'thấy phương án đầu tiên mà chưa phải cuộn').toBeLessThan(740 - (width < 1024 ? 60 : 0))
    for (let i = 0; i < 5; i++) {
      await page.locator(`[data-start="${i}"]`).click()
      await expect(page.locator(`[data-start="${i}"]`)).toHaveAttribute('aria-pressed', 'true')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      expect(await axe(page), `câu ${i}`).toEqual([])
      await page.locator('.start-opts .opt').nth(3).click()
      await expect(page.locator('.start-opts .is-correct')).toHaveCount(1)
      await expect(page.locator('[data-start-go]')).toBeVisible()
      expect(await axe(page), `câu ${i}, đã trả lời`).toEqual([])
    }
    expect(errors).toEqual([])
  })
}

test('hình kéo được bằng bàn phím và đọc được bằng trình đọc màn hình', async ({ page }) => {
  await fresh(page)
  const range = page.locator('#start-range')
  const before = await page.locator('.start-fig svg').innerHTML()
  await range.focus()
  await page.keyboard.press('End')
  expect(await page.locator('.start-fig svg').innerHTML()).not.toBe(before)
  await expect(range).toHaveAttribute('aria-valuetext', /12 m, 16 m, 20 m, 24 m/)
})

test('từ câu đầu tới kết quả đầu: câu ở trang chủ được giữ, tải lại không mất, xong thì hỏi lớp một lần', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await fresh(page)
  await expect(page.locator('#modal-root .modal-panel')).toHaveCount(0) // không còn hộp thoại chen ngang
  await page.locator('[data-pick="A"]').click()
  await page.locator('[data-start-go]').click()
  await expect(page.locator('#practice-count')).toHaveText('Câu 2/4')
  await expect(page.locator('#practice-progress-text')).toContainText('1/4')
  const ids = () => page.evaluate(() => JSON.parse(localStorage.getItem('labluyen_practice_guest')).ids)
  const list = await ids()
  await page.reload()
  await expect(page.locator('#practice-count')).toHaveText('Câu 2/4')
  expect(await ids()).toEqual(list)

  await page.locator('[data-action="finish-practice"]').first().evaluate((e) => e.click())
  await page.locator('[data-action="confirm-finish-practice"]').click() // còn câu trống nên vẫn hỏi lại
  await expect(page.locator('.rs-hero')).toBeVisible()
  const a = await page.evaluate(() => LabApp.Store.list()[0])
  expect(a.answers.phy_10_01).toBe('A')
  expect(a.total).toBe(4)

  await page.evaluate(() => { location.hash = '#/' }); await settle(page)
  await expect(page.locator('.p7-ask')).toBeVisible()
  expect(await axe(page)).toEqual([])
  await page.locator('[data-p7="grade"][data-g="12"]').click()
  await expect(page.locator('.p7-ask')).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('labluyen_profile_guest')).grade)).toBe(12)
  await page.reload(); await settle(page)
  await expect(page.locator('.p7-ask')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('không tải được câu đầu: vẫn còn tiêu đề và danh sách môn', async ({ page }) => {
  await page.route('**/start.js', (r) => r.abort())
  await page.goto('/index.html#/')
  await expect(page.locator('#view h1')).toHaveText('Hôm nay bạn muốn học môn nào?')
  await expect(page.locator('#home-start a[href^="#/bank/"]')).toHaveCount(5)
})

test('chuyên đề dài: mặc định 10 câu, lượt sau lấy câu chưa làm; vẫn chọn được tất cả', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  const t = await topicOf(page, 21)
  const open = async () => {
    await page.evaluate((h) => { location.hash = h }, `#/bank/${t.subject}`); await settle(page)
    await page.locator(`[data-action="open-practice-setup"][data-topic="${t.topic}"][data-grade="${t.grade}"]`).click()
  }
  await open()
  await expect(page.locator('#setup-start')).toHaveText('Bắt đầu (10 câu)')
  await clickChoice(page, 'setup-n', '0')
  await expect(page.locator('#setup-start')).toHaveText(`Bắt đầu (${t.ids.length} câu)`)
  await clickChoice(page, 'setup-n', '5')
  await page.locator('#setup-start').click()
  await expect(page.locator('#practice-count')).toHaveText('Câu 1/5')

  const rounds = []
  for (let k = 0; k < 2; k++) {
    // Trả lời đúng cả năm câu, kiểm tra hết rồi bấm Hoàn thành: không còn hộp hỏi lại.
    await page.evaluate(() => { location.hash = '#/history' }); await settle(page)
    const ids = await page.evaluate(({ href }) => new Promise((ok) => { location.hash = `${href}?types=multiple_choice&n=5`; setTimeout(() => ok(document.querySelectorAll('#practice-side .nav-dot').length), 300) }), t)
    expect(ids).toBe(5)
    const seen = []
    for (let i = 0; i < 5; i++) {
      const qid = await page.locator('[data-action="check-question"]').getAttribute('data-q')
      seen.push(qid)
      await page.evaluate((id) => {
        const q = LabApp.bankById.get(id)
        document.querySelector(`input[name="q_${id}"][value="${q.correctAnswer}"]`).click()
      }, qid)
      await page.locator('[data-action="check-question"]').click()
      await page.locator('.pr-main .btn').last().click()
    }
    rounds.push(seen)
    await expect(page.locator('.rs-hero')).toBeVisible()
    await expect(page.locator('.rs-actions .btn').first()).toHaveText('Làm 5 câu tiếp')
  }
  expect(new Set(rounds.flat()).size, 'hai lượt không trùng câu nào').toBe(10)
  expect(errors).toEqual([])
})

test('bấm Kiểm tra khi chưa trả lời: nhắc cạnh nút, không báo đỏ, tự mất khi trả lời', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await openApp(page, '#/bank')
  await page.evaluate(() => { const q = questionBank.find((x) => x.type === 'multiple_choice'); location.hash = `#/practice/${q.subject}/${q.grade}/${encodeURIComponent(q.topic)}` })
  await page.locator('[data-action="check-question"]').click()
  await expect(page.locator('#pr-need')).toContainText('Chọn một đáp án')
  await expect(page.locator('#toast-root .toast')).toHaveCount(0)
  const tops = await page.locator('.pr-actions .btn').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(new Set(tops).size, 'các nút vẫn nằm trên một hàng').toBe(1)
  expect(await axe(page)).toEqual([])
  const qid = await page.locator('[data-action="check-question"]').getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, 'A')
  await expect(page.locator('#pr-need')).toHaveCount(0)
})

for (const width of [360, 1280]) for (const theme of ['light', 'dark']) {
  test(`màn trống và trang lỗi ${width}px ${theme}: nói rõ chuyện gì, có một việc chính, axe sạch`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 740 })
    await openApp(page, '#/bank', { theme })
    for (const [hash, title, href] of [
      ['#/stats', 'Chưa có dữ liệu làm bài', '#/'], ['#/history', 'Chưa có lượt làm bài nào', '#/'], ['#/mistakes', 'Sổ tay của bạn đang trống', '#/'],
      ['#/practice/Physics/11/khong-co', 'Không có chuyên đề này', '#/bank/Physics'], ['#/practice/resume', 'Không còn bài làm dở', '#/bank'],
      ['#/result/khong-co', 'Không tìm thấy kết quả này', '#/history'], ['#/khong-co', 'Không tìm thấy trang', '#/'],
    ]) {
      await page.evaluate((h) => { location.hash = h }, hash); await settle(page)
      await expect(page.locator('#view'), hash).toContainText(title)
      await expect(page.locator('#view a.btn-primary'), hash).toHaveCount(1)
      await expect(page.locator('#view a.btn-primary'), hash).toHaveAttribute('href', href)
      expect(await overflow(page), hash).toBeLessThanOrEqual(0)
      expect(await axe(page), hash).toEqual([])
    }
    expect(errors).toEqual([])
  })
}

test('mất mạng khi mở trang: bấm Thử lại thì mở đúng trang đó', async ({ page }) => {
  await openApp(page, '#/bank')
  await page.route('**/features.js', (r) => r.abort())
  await page.evaluate(() => { location.hash = '#/stats' })
  await expect(page.locator('#view h1')).toHaveText('Chưa tải được trang này')
  await page.unroute('**/features.js')
  await page.locator('[data-action="retry-route"]').click()
  await expect(page.locator('#view h1')).toHaveText('Thống kê kiến thức')
})

test('làm đúng hết chuyên đề ngắn: mời sang chuyên đề khác thay vì làm lại', async ({ page }) => {
  await openApp(page, '#/bank')
  const [{ id }] = await seedHistory(page, { count: 3, wrong: 0 })
  await page.evaluate((id) => {
    const a = LabApp.Store.get(id)
    const q = LabApp.bankById.get(a.questionIds[0])
    LabApp.Store.add({ ...a, id: 'e2e_done', practice: { subject: q.subject, grade: q.grade, topic: q.topic, types: ['multiple_choice'], levels: ['easy'] } })
    location.hash = '#/result/e2e_done'
  }, id)
  await expect(page.locator('.rs-actions .btn-primary')).toHaveText('Chọn chuyên đề khác')
})

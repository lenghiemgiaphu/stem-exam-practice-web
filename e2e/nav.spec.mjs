// P10 — menu 5 nhóm + mục con, và trang "Hôm nay" mở thẳng vào việc cần làm.
import { test, expect, openApp, settle, seedHistory, clickChoice } from './fixtures.mjs'

const GROUPS = {
  'Hôm nay': ['#/', '#/plan'],
  'Luyện tập': ['#/bank', '#/review', '#/mistakes', '#/flashcards', '#/check-ai', '#/ai-quiz'],
  'Thi thử': ['#/exams'],
  'Tiến bộ': ['#/stats', '#/history', '#/profile'],
  'Lớp học': ['#/live', '#/builder'],
}
for (const [width, menu] of [[360, '#tabbar'], [1280, '#main-nav']]) {
  test(`${width}px: mọi trang tới được trong hai lần bấm, nhóm và mục con được đánh dấu đúng`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 800 })
    await openApp(page, '#/')
    await expect(page.locator(`${menu} a`)).toHaveText(Object.keys(GROUPS))
    for (const [group, pages] of Object.entries(GROUPS)) {
      for (const href of pages) {
        await page.locator(`${menu} a`, { hasText: group }).click()
        if (href !== pages[0]) await page.locator(`#subnav a[href="${href}"]`).click()
        await settle(page)
        expect(await page.evaluate(() => location.hash)).toBe(href)
        await expect(page.locator(`${menu} a[aria-current]`)).toHaveText(group)
        if (pages.length > 1) await expect(page.locator('#subnav a[aria-current="page"]')).toHaveAttribute('href', href)
        else await expect(page.locator('#subnav')).toBeHidden()
      }
    }
    expect(errors).toEqual([])
  })
}

test('ẩn thanh tab dưới trong Cá nhân hóa: nút menu ở header hiện ra thay thế', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/')
  await expect(page.locator('#menu-toggle')).toBeHidden()
  await page.evaluate(() => window.LabPrefs.set({ nav: { tabbar: false } }))
  await expect(page.locator('#tabbar')).toBeHidden()
  await page.locator('#menu-toggle').click()
  await expect(page.locator('#mobile-menu a')).toHaveText(Object.keys(GROUPS))
})

test('Hôm nay · người mới: chọn môn ngay, không còn trang quảng cáo', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/')
  await expect(page.locator('#view h1')).toHaveCount(1)
  await expect(page.locator('#home-start a[href^="#/bank/"]')).toHaveCount(5)
  await expect(page.locator('#view .hero-bg')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Hôm nay · đã học: đúng một việc chính, ưu tiên bài đang dở rồi tới câu cần ôn', async ({ page, errors }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 1, count: 6, wrong: 2 })
  await page.reload(); await settle(page)
  await expect(page.locator('.p7-task.is-first')).toHaveAttribute('id', 'p7-due')
  await expect(page.locator('.p7-task.is-first')).toContainText('2 câu sai chưa thuộc')
  await expect(page.locator('.p7-tasks .btn-primary')).toHaveCount(1)
  await expect(page.locator('#view h1')).toHaveCount(1)

  await page.evaluate(() => { const q = questionBank.find((x) => x.type === 'multiple_choice'); location.hash = `#/practice/${q.subject}/${q.grade}/${encodeURIComponent(q.topic)}` })
  await page.waitForSelector('#practice-stage .opt')
  const qid = await page.locator('#practice-stage input[type=radio]').first().getAttribute('data-q')
  await clickChoice(page, `q_${qid}`, 'A')
  await page.evaluate(() => { location.hash = '#/' }); await settle(page)
  await expect(page.locator('.p7-task.is-first')).toHaveAttribute('id', 'p7-resume')
  await expect(page.locator('.p7-tasks .btn-primary')).toHaveCount(1)
  const cta = await page.locator('.p7-task.is-first .btn').evaluate((e) => e.getBoundingClientRect().bottom)
  expect(cta, 'nút của việc chính nằm trong màn hình đầu tiên').toBeLessThan(700)

  // Ẩn khối "Cần ôn" trong Cá nhân hóa thì việc chính không được rơi vào khối đã ẩn.
  await page.evaluate(() => { localStorage.removeItem('labluyen_practice_guest'); window.LabApp.route() }); await settle(page)
  await page.evaluate(() => window.LabLayout.setHidden('home', 'today.due', true))
  await expect(page.locator('.p7-task.is-first')).toHaveAttribute('id', 'p7-topic')
  expect(errors).toEqual([])
})

test('Hôm nay · không tải được mô-đun: vẫn chọn môn được, không kẹt ở "Đang tải"', async ({ page }) => {
  await openApp(page, '#/')
  await seedHistory(page, { attempts: 1 })
  await page.route('**/today.js', (r) => r.abort())
  await page.reload()
  await expect(page.locator('#p7-today')).toHaveCount(0, { timeout: 10000 })
  await expect(page.locator('#home-start a[href^="#/bank/"]')).toHaveCount(5)
})

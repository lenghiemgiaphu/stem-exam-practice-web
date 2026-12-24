// Landing React "/" và trang quản trị: trợ năng, tràn ngang, tương phản nút chính (P9 — trước đó e2e chỉ quét route của SPA).
import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './fixtures.mjs'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function open(page, url, width, theme) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme })
  await page.addInitScript((t) => localStorage.setItem('labluyen_theme', t), theme)
  await page.setViewportSize({ width, height: 800 })
  await page.goto(url)
  await page.waitForLoadState('load')
}

for (const width of [360, 768, 1280]) {
  for (const theme of ['light', 'dark']) {
    test(`landing · ${width}px · ${theme}: không vi phạm axe, không tràn ngang`, async ({ page, errors }) => {
      await open(page, '/', width, theme)
      await expect(page.locator('h1')).toBeVisible()
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)) }
        scrollTo(0, 0)
      })
      await page.waitForTimeout(400)
      const res = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
      expect(errors).toEqual([])
    })
  }
}

test('nút chính của landing: nền một màu, chữ đạt ≥ 4,5:1 (sáng và tối)', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await open(page, '/', 1280, theme)
    const rows = await page.evaluate(() => {
      const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const rgbs = (s) => [...s.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].map((m) => m.slice(1, 4).map(Number))
      return [...document.querySelectorAll('.landing .ln-btn-primary')].map((e) => {
        const c = getComputedStyle(e)
        const fg = lum(rgbs(c.color)[0])
        const bg = lum(rgbs(c.backgroundColor)[0])
        return { text: e.textContent.trim(), image: c.backgroundImage, alpha: /rgba/.test(c.backgroundColor), min: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) }
      })
    })
    expect(rows.length).toBeGreaterThanOrEqual(2)
    for (const r of rows) {
      expect([r.image, r.alpha], `${theme}: "${r.text}" phải có nền đặc một màu`).toEqual(["none", false])
      expect(r.min, `${theme}: "${r.text}"`).toBeGreaterThanOrEqual(4.5)
    }
  }
})

test('trang quản trị khi chưa đăng nhập: không vi phạm axe, không tràn ngang ở 360px', async ({ page }) => {
  await open(page, '/admin/analytics', 360, 'light')
  const res = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  expect(res.violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
})

test('màn đầu: kéo M thì đồ thị được tô và số đọc đổi; bàn phím làm được y như vậy', async ({ page }) => {
  await open(page, '/', 1280, 'light')
  const gp = page.locator('.ln-hero .gp')
  await expect(gp).toHaveAttribute('data-on', '1')
  const box = await gp.locator('.gp-svg').boundingBox()
  const dot = await gp.locator('.gp-dot').boundingBox()
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 }) // x = 1, đồ thị đang đi xuống
  await page.mouse.up()
  await expect(gp.locator('.gp-read')).toContainText('đang đi xuống')
  expect(Number(await gp.locator('.gp-seen').getAttribute('width'))).toBeGreaterThan(100)
  // Thay đúng số x đang hiện vào y' = 3x² − 6x phải ra số y' đang hiện (sai số làm tròn 0,005).
  const [sx, sy] = (await gp.locator('.gp-read').innerText()).replace(/−/g, '-').match(/-?\d+(?:,\d+)?/g).map((s) => Number(s.replace(',', '.')))
  expect(Math.abs(3 * sx * sx - 6 * sx - sy)).toBeLessThanOrEqual(0.0051)
  const range = page.getByRole('slider', { name: /Hoành độ điểm M/ })
  await range.focus()
  await page.keyboard.press('Home')
  await expect(range).toHaveAttribute('aria-valuetext', /đang đi lên/)
  await page.getByRole('button', { name: /A \(0; 2\)/ }).click()
  await expect(page.locator('.ln-sheet-fb')).toContainText('Chưa đúng')
  await page.getByRole('button', { name: /B \(−∞; 0\)/ }).click()
  await expect(page.locator('.ln-sheet-fb')).toContainText('Đúng rồi')
  await expect(page.getByRole('link', { name: 'Làm tiếp chuyên đề này' })).toBeVisible()
})

test('điện thoại 360px: kéo M không làm trang trôi, vuốt dọc trên đồ thị vẫn cuộn được', async ({ page }) => {
  await open(page, '/', 360, 'light')
  expect(await page.locator('.ln-hero .gp-svg').evaluate((e) => getComputedStyle(e).touchAction)).toBe('pan-y')
})

test('mọi chuyên đề và số liệu ghi trên landing đều có thật trong ngân hàng', async ({ page }) => {
  await open(page, '/', 1280, 'light')
  const hrefs = await page.locator('.ln-topics a, .ln-subj h3 a').evaluateAll((a) => a.map((x) => decodeURIComponent(x.hash)))
  expect(hrefs.length).toBeGreaterThan(15)
  const lead = await page.locator('.ln-hero .ln-lead').innerText()
  await page.goto('/index.html#/bank')
  const real = await page.evaluate(() => ({
    routes: questionBank.map((q) => `#/practice/${q.subject}/${q.grade}/${q.topic}`).concat([...new Set(questionBank.map((q) => `#/bank/${q.subject}`))]),
    total: questionBank.length, exams: mockExams.length, noExplain: questionBank.filter((q) => !String(q.explanation || '').trim()).length,
    hero: questionBank.find((q) => q.id === 'mat_12_01'),
  }))
  expect(hrefs.filter((h) => !real.routes.includes(h))).toEqual([])
  expect(lead).toContain(`${real.total} câu hỏi`)
  expect(lead).toContain(`${real.exams} đề`)
  expect(real.noExplain).toBe(0) // "câu nào cũng có lời giải"
  expect(real.hero.correctAnswer).toBe('B')
})

test('landing và ứng dụng không gọi Google Fonts; phông tự lưu nạp được', async ({ page }) => {
  const hosts = new Set()
  page.on('request', (r) => hosts.add(new URL(r.url()).host))
  for (const url of ['/', '/admin/analytics', '/index.html#/bank']) {
    await page.goto(url)
    await page.waitForLoadState('load')
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily), url).toMatch(/^"?Onest/)
    const ok = await page.evaluate(async () => { await document.fonts.ready; return ['400 16px Onest', '700 32px Podkova'].map((f) => document.fonts.check(f, 'Điểm số ậẵữ')) })
    expect(ok, url).toEqual([true, true])
  }
  expect([...hosts].filter((h) => /fonts\.g/.test(h))).toEqual([])
})

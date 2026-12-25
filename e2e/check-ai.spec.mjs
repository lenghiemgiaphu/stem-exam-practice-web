// "Bắt lỗi AI" (#/check-ai): đi hết một lượt, chỉ ra bước sai, xem phản hồi, lưu trên máy và không gửi gì ra mạng.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle } from './fixtures.mjs'

/** Câu đang mở: đối chiếu chữ của các bước với dữ liệu để biết bản nào đang hiện. Trả { id, at, n }. */
const current = (page) => page.evaluate(() => {
  const { LabCheckCore: C, LabCheckData: D, LabApp: App } = window
  const flat = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim() }
  const shown = [...document.querySelectorAll('label.ck-step:not(.is-all) .ck-tx')].map((e) => { const c = e.cloneNode(true); c.querySelector('.sr-only').remove(); return flat(c.innerHTML) }).join('|')
  for (const it of D.ITEMS) for (const f of [null, ...it.flaws]) {
    const steps = C.stepsOf(it, f && f.id)
    if (steps.map((t) => flat(App.rich(t))).join('|') === shown) return { id: it.id, at: f ? f.at : -1, n: steps.length }
  }
  return null
})
const choose = (page, name, v) => page.locator(`label:has(input[name="${name}"][value="${v}"])`).click()
async function answer(page, pick, conf) {
  await choose(page, 'ck-pick', pick)
  await choose(page, 'ck-conf', conf)
  await page.getByRole('button', { name: 'Chốt' }).click()
  await expect(page.locator('.ck-verdict')).toBeFocused()
}
const begin = (page) => page.getByRole('button', { name: /Bắt đầu 6 câu/ }).click()
const axe = async (page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)

test('trả lời đúng cả lượt: phản hồi khớp từng câu, kết quả và bản ghi trên máy đúng, không gọi API', async ({ page, errors }) => {
  const api = []
  page.on('request', (r) => { if (r.url().includes('/api/')) api.push(r.url()) })
  await openApp(page, '#/check-ai')
  await settle(page)
  await expect(page.locator('#view')).toContainText('không phải câu trả lời của một AI thật')
  api.length = 0
  await begin(page)
  let wrong = 0
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('h1')).toHaveText(`Câu ${i + 1} / 6`)
    const c = await current(page)
    expect(c).not.toBeNull()
    await answer(page, c.at, 2)
    if (c.at >= 0) {
      wrong++
      await expect(page.locator('.ck-verdict')).toContainText('bắt đúng chỗ sai')
      await expect(page.locator('.is-flaw .ck-no')).toHaveText(String(c.at + 1))
      await expect(page.locator('.ck-fix')).toContainText('Sửa lại')
    } else {
      await expect(page.locator('.ck-verdict')).toContainText('không sai bước nào')
      await expect(page.locator('.is-flaw')).toHaveCount(0)
    }
    await page.locator('[data-ck="next"]').click()
  }
  await expect(page.locator('h1')).toHaveText('Lượt này bạn phán đoán đúng cả')
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.locator('.ck-panel')).toContainText(`Bạn nhận ra ${wrong}/${wrong}.`)
  await expect(page.locator('.ck-panel')).toContainText('Rất chắc: đúng 6/6')
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('labluyen_check_guest')))
  expect(Object.keys(log.first)).toHaveLength(6)
  expect(api).toEqual([])
  await page.getByRole('button', { name: 'Kết thúc' }).click()
  await expect(page.locator('.ck-past')).toContainText(`${wrong}/${wrong}`)
  expect(errors).toEqual([])
})

test('nhầm: tin lời giải sai, nghi lời giải đúng, nhầm bước đều được nói rõ', async ({ page, errors }) => {
  await openApp(page, '#/check-ai')
  await settle(page)
  await begin(page)
  const seen = new Set()
  for (let i = 0; i < 6; i++) {
    const c = await current(page)
    const near = c.at >= 0 && seen.has('missed')
    await answer(page, c.at < 0 ? 0 : near ? (c.at === 0 ? 1 : 0) : -1, 2)
    const kind = c.at < 0 ? 'doubted' : near ? 'near' : 'missed'
    seen.add(kind)
    await expect(page.locator('.ck-verdict')).toContainText({ doubted: 'đúng hết, kể cả bước 1', near: 'Lời giải có sai thật', missed: `sai ở bước ${c.at + 1}` }[kind])
    await page.locator('[data-ck="next"]').click()
  }
  expect([...seen].sort()).toEqual(['doubted', 'missed', 'near'])
  await expect(page.locator('h1')).toHaveText('Có lần bạn rất chắc mà vẫn nhầm')
  expect(errors).toEqual([])
})

test('bàn phím và thiếu lựa chọn: báo cần chọn gì, chuyển trang rồi quay lại vẫn giữ lượt', async ({ page, errors }) => {
  await openApp(page, '#/check-ai')
  await settle(page)
  await page.getByRole('button', { name: 'Toán', exact: true }).click()
  await begin(page)
  await expect(page.locator('.ck-tag')).toContainText('Toán')
  const stem = await page.locator('.ck-stem').textContent()
  await page.getByRole('button', { name: 'Chốt' }).click()
  await expect(page.locator('.ck-need')).toContainText('Hãy chọn một bước')
  await expect(page.locator('input[name="ck-pick"][value="0"]')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('input[name="ck-pick"][value="1"]')).toBeChecked()
  await page.keyboard.press('Enter')
  await expect(page.locator('.ck-need')).toContainText('mức chắc chắn')
  await page.evaluate(() => { location.hash = '#/bank' })
  await settle(page)
  await page.evaluate(() => { location.hash = '#/check-ai' })
  await expect(page.locator('.ck-stem')).toHaveText(stem)
  await expect(page.locator('input[name="ck-pick"][value="1"]')).toBeChecked()
  expect(errors).toEqual([])
})

for (const width of [360, 768, 1280]) for (const theme of ['light', 'dark']) {
  test(`axe và tràn ngang ở câu hỏi, phản hồi, kết quả · ${width}px · ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 800 })
    await openApp(page, '#/check-ai', { theme })
    await settle(page)
    await begin(page)
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    let flawed = false
    for (let i = 0; i < 6; i++) {
      const c = await current(page)
      await choose(page, 'ck-pick', 0)
      await choose(page, 'ck-conf', 1)
      if (i === 0) expect(await axe(page)).toEqual([])
      expect(await over()).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: 'Chốt' }).click()
      expect(await over()).toBeLessThanOrEqual(0)
      if (c.at >= 0 && !flawed) { flawed = true; expect(await axe(page)).toEqual([]) }
      await page.locator('[data-ck="next"]').click()
    }
    expect(await axe(page)).toEqual([])
    expect(await over()).toBeLessThanOrEqual(0)
  })
}

// Gia sư tìm chỗ hiểu sai trong màn luyện tập: giấu đáp án, hỏi, kết luận, mở lời giải, làm lại.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, clickChoice } from './fixtures.mjs'

/** Mở đúng một câu rồi trả lời. */
async function answer(page, qid, value) {
  await page.evaluate((id) => {
    const q = window.LabApp.bankById.get(id)
    localStorage.removeItem('labluyen_practice_guest') // không khôi phục bài dở của lượt trước
    window.LabApp.startPracticeSession({ list: [q], meta: { subject: q.subject }, heading: 'E2E' })
  }, qid)
  await page.waitForSelector(`#card-${qid}`)
  const input = page.locator(`#sa_${qid}`)
  if (await input.count()) await input.fill(value)
  else await clickChoice(page, `q_${qid}`, value)
  await page.locator('[data-action="check-question"]').click()
}
// Bấm phương án "bẫy" (hoặc đúng) của câu gia sư đang hỏi, bất kể thứ tự hiển thị.
const pick = (page, which) => page.evaluate((w) => {
  const { ERRORS } = window.LabDxData
  const keys = [...document.querySelectorAll('[data-dx-pick]')].map((b) => b.querySelector('annotation')?.textContent ?? b.textContent.trim())
  const e = Object.values(ERRORS).find((x) => x.options.length === keys.length && x.options.every((o) => keys.includes(o.replace(/^\$|\$$/g, '')) || keys.includes(o)) )
  document.querySelector(`[data-dx-pick="${e[w]}"]`).click()
}, which)

test('sai câu có mô hình: đáp án bị giấu, mắc bẫy thì gia sư nói đúng chỗ lệch, mở được lời giải', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'phy_11_33', 'D')
  const card = page.locator('.dx')
  await expect(card).toBeVisible()
  await expect(page.locator('.explain-box')).toBeHidden()
  await expect(page.locator('.opt.is-correct')).toHaveCount(0)
  await expect(page.getByLabel('Đáp án đúng')).toBeHidden()
  await pick(page, 'trap')
  await expect(card).toContainText('quên hệ số ½')
  await card.getByRole('button', { name: 'Xem lời giải' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.locator('.explain-box')).toBeVisible()
  await expect(page.locator('.opt.is-correct')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('trả lời đúng câu kiểm tra → không gán lỗi; làm lại thì câu mở lại từ đầu', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'mat_12_01', 'A')
  await pick(page, 'ok')
  await expect(page.locator('.dx-say')).toContainText('chỉ tính nhầm')
  await page.locator('.dx [data-action="retry-question"]').click()
  await expect(page.locator('.dx')).toHaveCount(0)
  await expect(page.locator('[data-action="check-question"]')).toBeVisible()
  expect(errors).toEqual([])
})

test('câu điền số cũng giấu đáp án chuẩn; làm đúng hoặc sai kiểu lạ thì gia sư không xuất hiện', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'phy_11_138', '50')
  await expect(page.locator('.dx')).toBeVisible()
  await expect(page.locator('.sa-box.is-key')).toBeHidden()
  for (const [id, v] of [['phy_11_138', '40'], ['phy_11_138', '7'], ['phy_11_107', 'D']]) {
    await page.evaluate(() => { location.hash = '#/bank' })
    await settle(page)
    await answer(page, id, v)
    await expect(page.locator('.explain-box')).toBeVisible()
    await page.waitForFunction(() => !!window.LabFeatures?.diagnose)
    await expect(page.locator('.dx')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

for (const theme of ['light', 'dark']) {
  test(`${theme}, 360px: mọi hình vẽ được, không tràn ngang, 0 lỗi axe`, async ({ page, errors }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openApp(page, '#/bank', { theme })
    const ids = [['phy_11_19', 'C'], ['phy_11_18', 'C'], ['phy_11_32', 'D'], ['phy_11_32', 'C'], ['phy_11_113', 'B'], ['phy_11_79', 'A'], ['mat_10_05', 'A'], ['mat_12_02', 'A'], ['mat_11_01', 'B'], ['mat_11_02', 'A'], ['mat_12_06', 'C'], ['mat_12_10', 'A'], ['mat_12_11', 'A'], ['mat_12_14', 'A'], ['mat_12_15', 'A']]
    for (const [id, v] of ids) {
      await page.evaluate(() => { location.hash = '#/bank' })
      await settle(page)
      await answer(page, id, v)
      await expect(page.locator('.dx'), id).toBeVisible()
      await pick(page, 'trap')
      await page.locator('.dx-why summary').click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), id).toBeLessThanOrEqual(1)
      const { violations } = await new AxeBuilder({ page }).include('.dx').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((x) => `${id} ${x.id}: ${x.nodes[0].html}`)).toEqual([])
    }
    expect(errors).toEqual([])
  })
}

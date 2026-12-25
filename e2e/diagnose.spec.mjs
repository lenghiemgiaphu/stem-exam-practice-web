// Gia sư tìm chỗ hiểu sai trong màn luyện tập: giấu đáp án, đoán trước xem sau, dựng lại đường tính, làm lại, câu khác cùng bẫy.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, settle, clickChoice } from './fixtures.mjs'

async function start(page, ids) {
  await page.evaluate((ids) => {
    const list = ids.map((id) => window.LabApp.bankById.get(id))
    localStorage.removeItem('labluyen_practice_guest') // không khôi phục bài dở của lượt trước
    window.LabApp.startPracticeSession({ list, meta: { subject: list[0].subject, grade: list[0].grade, topic: list[0].topic }, heading: 'E2E' })
  }, ids)
  await page.waitForSelector(`#card-${ids[0]}`)
}
/** Trả lời câu đang mở. */
async function reply(page, qid, value) {
  const input = page.locator(`#sa_${qid}`)
  if (await input.count()) await input.fill(value)
  else await clickChoice(page, `q_${qid}`, value)
  await page.locator('[data-action="check-question"]').click()
}
async function answer(page, qid, value) {
  await start(page, [qid])
  await reply(page, qid, value)
}
// Câu kiểm tra: phương án 0 luôn là bẫy, 1 luôn là đáp án đúng, dù hiển thị theo thứ tự nào.
const TRAP = 0
const OK = 1
const pick = (page, i) => page.locator(`[data-dx-pick="${i}"]`).click()
/** Mắc bẫy, rồi ở câu thứ hai lại mắc bẫy hoặc nhận dòng tính của lỗi đang nghi (cũng là phương án 0). */
async function fallTwice(page) {
  await pick(page, TRAP)
  await page.locator('[data-dx-next]').click()
  await pick(page, TRAP)
}

test('sai câu có mô hình: giấu đáp án, mắc bẫy thì nói đúng chỗ lệch và dựng lại phép tính, mở được lời giải', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'phy_11_33', 'D')
  const card = page.locator('.dx')
  await expect(card).toBeVisible()
  await expect(page.locator('.explain-box')).toBeHidden()
  await expect(page.locator('.opt.is-correct')).toHaveCount(0)
  await expect(page.getByLabel('Đáp án đúng')).toBeHidden()
  await pick(page, TRAP)
  await expect(card).not.toContainText('quên hệ số ½') // mới một bằng chứng: chưa được đổ lỗi, cũng không mớm lời
  await card.getByRole('button', { name: 'Câu tiếp theo' }).click()
  await expect(card).toContainText('Dòng nào giống cách bạn vừa tính?')
  await expect(card.locator('.dx-line')).toHaveCount(3)
  await expect(card.locator('.dx-opt').last()).toContainText('Không dòng nào')
  await card.getByRole('button', { name: 'W = 0,05 × 3² × 0,04²', exact: true }).click()
  await expect(card).toContainText('quên hệ số ½')
  await expect(card.locator('.dx-calc mark.is-miss')).toContainText('½')
  await expect(card.locator('.dx-trace')).toContainText('Ra đúng phương án D')
  await card.getByRole('button', { name: 'Xem lời giải' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.locator('.explain-box')).toBeVisible()
  await expect(page.locator('.opt.is-correct')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('đoán trước, xem sau: chưa chọn thì không có thanh kéo hay số đo, chọn xong hình mới chạy', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'phy_11_113', 'B')
  await expect(page.locator('.dx-svg')).toHaveCount(1)
  await expect(page.locator('.dx-range, .dx-note')).toHaveCount(0)
  await pick(page, TRAP)
  const range = page.locator('.dx-range')
  await expect(range).toBeVisible()
  await expect(range).toHaveAttribute('aria-valuetext', /chu kì/)
  await range.press('Home')
  await expect(page.locator('.dx-note')).toContainText('Sau 0 chu kì')
  expect(errors).toEqual([])
})

test('trả lời đúng câu kiểm tra → không gán lỗi; làm lại thì câu mở lại từ đầu', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await answer(page, 'mat_12_01', 'A')
  await pick(page, OK)
  await expect(page.locator('.dx-say')).toContainText('chỉ tính nhầm')
  await page.locator('.dx [data-action="retry-question"]').click()
  await expect(page.locator('.dx')).toHaveCount(0)
  await expect(page.locator('[data-action="check-question"]')).toBeVisible()
  expect(errors).toEqual([])
})

test('không nhận dòng nào → nói thẳng là không biết; nhận dòng đúng → chỉ là bấm nhầm', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  for (const [name, say] of [[/^Không dòng nào/, 'không đoán bừa nữa'], ['W = ½ × 0,05 × 3² × 0,04²', 'Dòng đó đặt đúng rồi']]) {
    await page.evaluate(() => { location.hash = '#/bank' })
    await settle(page)
    await answer(page, 'phy_11_33', 'D')
    await pick(page, TRAP)
    await page.locator('[data-dx-next]').click()
    await page.getByRole('button', { name }).click()
    await expect(page.locator('.dx-say')).toContainText(say)
    await expect(page.locator('.dx-trace')).toHaveCount(0)
    await expect(page.locator('.dx-say')).not.toContainText('quên hệ số')
    await expect(page.locator('[data-dx-sibling]')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('làm lại đúng → chèn một câu khác có cùng bẫy, tải lại trang vẫn còn; tránh được bẫy thì được xác nhận', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  await start(page, ['phy_11_33', 'phy_11_18'])
  await reply(page, 'phy_11_33', 'D')
  await fallTwice(page)
  await page.locator('.dx [data-action="retry-question"]').click()
  // Đề bài phải tự cuộn về tầm mắt; đợi cuộn mượt xong rồi mới bấm theo toạ độ.
  await expect(page.locator('input[name="q_phy_11_33"][value="A"]').locator('xpath=ancestor::label')).toBeInViewport({ ratio: 1 })
  await page.waitForFunction(() => new Promise((ok) => { const y = scrollY; setTimeout(() => ok(scrollY === y), 150) }))
  await reply(page, 'phy_11_33', 'A')
  await page.getByRole('button', { name: 'Câu khác cùng bẫy' }).click()
  await expect(page.locator('#practice-count')).toHaveText('Câu 2/3')
  const next = await page.locator('#practice-stage article').getAttribute('data-qid')
  expect(await page.evaluate((id) => window.LabDxCore.errorsOf(window.LabDxData.MODELS[id]).includes('half'), next)).toBe(true)
  const key = await page.evaluate((id) => window.LabApp.bankById.get(id).correctAnswer.replace('.', ','), next)
  await reply(page, next, key)
  await expect(page.locator('.dx')).toContainText('lần này bạn đã tránh được')
  await page.reload()
  await expect(page.locator('#practice-count')).toHaveText('Câu 2/3')
  expect(errors).toEqual([])
})

test('câu điền số cũng giấu đáp án chuẩn; làm đúng hoặc sai kiểu lạ thì gia sư không xuất hiện', async ({ page, errors }) => {
  await openApp(page, '#/bank')
  for (const [id, v] of [['phy_11_138', '40'], ['phy_11_138', '7'], ['phy_11_107', 'D']]) {
    await page.evaluate(() => { location.hash = '#/bank' })
    await settle(page)
    await answer(page, id, v)
    await expect(page.locator('.explain-box')).toBeVisible()
    await page.waitForFunction(() => !!window.LabFeatures?.diagnose)
    await expect(page.locator('.dx')).toHaveCount(0)
  }
  await answer(page, 'phy_11_138', '50')
  await expect(page.locator('.dx')).toBeVisible()
  await expect(page.locator('.sa-box.is-key')).toBeHidden()
  await pick(page, TRAP) // số tự điền trùng khít con số của lỗi, lại mắc bẫy: đủ chắc, không hỏi thêm
  await expect(page.locator('.dx-trace')).toContainText('Ra đúng con số bạn đã điền')
  expect(errors).toEqual([])
})

for (const theme of ['light', 'dark']) {
  test(`${theme}, 360px: mọi kiểu hình trước và sau khi chọn đều vẽ được, không tràn ngang, 0 lỗi axe`, async ({ page, errors }) => {
    test.setTimeout(180_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 360, height: 780 })
    await openApp(page, '#/bank', { theme })
    await answer(page, 'phy_11_33', 'D')
    await fallTwice(page)
    await page.locator('.dx-why summary').click()
    const axe = async (tag) => {
      const { violations } = await new AxeBuilder({ page }).include('.dx').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((x) => `${tag} ${x.id}: ${x.nodes[0].html}`)).toEqual([])
    }
    await axe('kết luận')
    await page.evaluate(() => { location.hash = '#/bank' })
    await settle(page)
    await answer(page, 'phy_11_19', 'C')
    await pick(page, TRAP)
    await page.locator('[data-dx-next]').click()
    await expect(page.locator('.dx-line')).toHaveCount(3)
    await axe('dòng nào')
    await page.evaluate(() => { location.hash = '#/bank' })
    await settle(page)
    await answer(page, 'phy_11_113', 'B')
    await pick(page, TRAP)
    await axe('hình')
    const { bad, types, unused } = await page.evaluate(() => {
      const { ERRORS, probeOf } = window.LabDxErrors
      const host = document.querySelector('.dx-stage')
      const bad = []
      const seenTypes = new Set()
      for (const err of Object.keys(ERRORS)) for (let round = 0; round < 16; round++) { // 6 vòng thì 1,9% số lần chạy không bốc trúng hình "wave"
        const { scene, options } = probeOf(err, window.LabDxCore.picker())
        if (!scene) continue
        seenTypes.add(scene.type)
        for (const picked of [null, ...options.keys()]) {
          window.LabDxScenes.mount(host, scene, { seen: picked !== null, picked })
          const range = host.querySelector('input')
          for (const v of range ? [range.min, range.max] : [null]) {
            if (v !== null) { range.value = v; range.dispatchEvent(new Event('input')) }
            const svg = host.querySelector('svg')
            if (/NaN|undefined|Infinity/.test(host.innerHTML) || (picked !== null && !svg?.childElementCount)) bad.push(`${err} ${scene.type} ${picked} ${v}`)
            if (host.scrollWidth > host.clientWidth + 1) bad.push(`tràn: ${err} ${scene.type}`)
            const box = svg?.viewBox.baseVal
            for (const t of svg?.querySelectorAll('text') || []) { // nhãn phải nằm trong khung hình
              const b = t.getBBox()
              if (b.x < -2 || b.x + b.width > box.width + 2) bad.push(`nhãn ra ngoài: ${err} ${scene.type} ${picked} ${v} "${t.textContent}"`)
            }
          }
        }
      }
      return { bad: [...new Set(bad)], types: seenTypes.size, unused: Object.keys(window.LabDxScenes.SCENES).filter((t) => !seenTypes.has(t)) }
    })
    expect(bad).toEqual([])
    expect(unused).toEqual([])
    expect(types).toBeGreaterThan(35)
    for (const err of ['vmax', 'halfwave', 'nor', 'subset', 'qsign', 'index']) {
      await page.evaluate((e) => window.LabDxScenes.mount(document.querySelector('.dx-stage'), window.LabDxErrors.probeOf(e, window.LabDxCore.picker()).scene, { seen: true, picked: 0 }), err)
      await axe(err)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    expect(errors).toEqual([])
  })
}

for (const [theme, width] of [['light', 360], ['dark', 1280]]) {
  test(`Bẫy hay mắc (${theme}, ${width}px): gom đúng từ lịch sử, có bằng chứng, luyện được, 0 lỗi axe`, async ({ page, errors }) => {
    await page.setViewportSize({ width, height: 800 })
    await openApp(page, '#/bank', { theme })
    await page.goto('/index.html#/mistakes')
    await settle(page)
    await page.locator('#p7m-tab-traps').click()
    await expect(page.locator('#p7m-traps')).toContainText('Chưa thấy bẫy nào')
    await page.evaluate(() => {
      const answers = { phy_11_33: 'D', phy_11_32: 'D', phy_11_18: 'C', phy_11_138: '40' }
      window.LabApp.Store.add({ id: 'e2e_traps', type: 'practice', title: 'E2E', createdAt: Date.now(), durationSec: 0, spentSec: 60, times: {}, questionIds: Object.keys(answers), answers, total: 4, correct: 1, score: 2.5, accuracy: 0.25 })
    })
    await page.locator('#p7m-tab-all').click()
    await page.locator('#p7m-tab-traps').click()
    const often = page.locator('section[aria-labelledby="dxm-often"]')
    await expect(often.locator('.dxm-card')).toHaveCount(1)
    await expect(often).toContainText('Quên hệ số ½')
    await expect(often).toContainText('Sập 2 lần')
    await often.locator('summary').click()
    await expect(often).toContainText('Có vẻ bạn đã tính: W = 0,05 × 3² × 0,04²')
    await expect(page.locator('section[aria-labelledby="dxm-watch"]')).toContainText('Sập 1 lần')
    const { violations } = await new AxeBuilder({ page }).include('#p7m-panel').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((x) => `${x.id}: ${x.nodes[0].html}`)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${theme}.png`, fullPage: true })
    await often.getByRole('button', { name: /^Luyện \d câu có bẫy này/ }).click()
    await expect(page.locator('#practice-stage article')).toBeVisible()
    expect(await page.evaluate(() => window.LabApp.practiceTodo().length)).toBeGreaterThan(1)
    expect(errors).toEqual([])
  })
}

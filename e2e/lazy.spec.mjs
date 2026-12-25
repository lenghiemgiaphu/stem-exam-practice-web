// Bảo vệ hạng mục B (nạp lười): vào thẳng URL có hash, đăng ký Quiz AI lúc khởi động, stub LabExport, offline.
import http from 'node:http'
import { test, expect, openApp, prepare, settle, seedHistory } from './fixtures.mjs'

const LAZY_FILES = ['features.js', 'live.js', 'about.js', 'export.js', 'game-ui.js', 'ai-stream.js']

test('JS đồng bộ KHÔNG chứa các tệp đã chuyển sang nạp lười', async ({ page }) => {
  const loaded = []
  page.on('request', (r) => { if (r.url().endsWith('.js')) loaded.push(r.url().split('/').pop()) })
  await openApp(page, '#/')
  await settle(page)
  for (const f of LAZY_FILES) expect(loaded, `${f} bị nạp ở trang chủ`).not.toContain(f)
  expect(loaded).toContain('boot.js')
})

const DIRECT = [
  ['#/live', 'live.js', /Live|Arena|phòng/i],
  ['#/live/join/123456', 'live.js', /mã|tham gia|phòng/i],
  ['#/stats', 'features.js', /Thống kê/i],
  ['#/review', 'features.js', /Ôn tập/i],
  ['#/ai-quiz', 'features.js', /quiz/i],
  ['#/about', 'about.js', /LabLuyen|Giới thiệu|câu hỏi thường gặp/i],
  ['#/check-ai', 'check.js', /Bắt lỗi AI/],
  ['#/profile', 'game-ui.js', /Nhiệm vụ|Thành tích|cấp/i],
]
for (const [hash, file, re] of DIRECT) {
  test(`vào thẳng ${hash} → nạp ${file} và render đúng (1 lần)`, async ({ page, errors }) => {
    const loaded = []
    page.on('request', (r) => { if (r.url().endsWith('.js')) loaded.push(r.url().split('/').pop()) })
    await openApp(page, hash)
    await settle(page)
    expect(loaded).toContain(file)
    expect(loaded.filter((f) => f === file)).toHaveLength(1)
    await expect(page.locator('#view')).toContainText(re)
    expect(errors).toEqual([])
  })
}

test('quiz AI đã lưu được đăng ký vào bankById ngay khi khởi động (trang Kết quả không hỏng)', async ({ page, errors }) => {
  const quiz = {
    id: 'aiq_e2e', title: 'Quiz E2E', createdAt: 1700000000000, sourceLabel: 'test', keyPoints: ['ý 1'],
    questions: [{ id: 'aiq_e2e_1', type: 'multiple_choice', subject: 'General', grade: 11, topic: 'Quiz E2E', level: 'Nhận biết',
      question: 'Một cộng một bằng mấy?', options: { A: '1', B: '2', C: '3', D: '4' }, correctAnswer: 'B', explanation: 'Vì 1+1=2.' }],
  }
  await openApp(page, '#/', { extra: { labluyen_aiquiz_guest: [quiz] } })
  await settle(page)
  expect(await page.evaluate(() => window.LabApp.bankById.has('aiq_e2e_1'))).toBe(true)
  await page.evaluate(() => window.LabApp.Store.add({ id: 'h_aiq', type: 'practice', title: 'AI', createdAt: Date.now(), durationSec: 0, spentSec: 5, times: {}, questionIds: ['aiq_e2e_1'], answers: { aiq_e2e_1: 'A' }, total: 1, correct: 0, score: 0, accuracy: 0 }))
  await page.evaluate(() => { location.hash = '#/result/h_aiq' })
  await settle(page)
  await expect(page.locator('#view')).toContainText('Đáp án đúng: B. 2')
  expect(errors).toEqual([])
})

test('Xuất đề: stub LabExport tự nạp export.js và mở hộp thoại', async ({ page, errors }) => {
  await openApp(page, '#/practice/Physics/11')
  await settle(page)
  const before = await page.evaluate(() => window.LabExport && !!window.LabExport.buildPaper)
  expect(before).toBeFalsy() // mới chỉ là stub
  await page.evaluate(() => window.LabExport.open({ title: 'T', questions: questionBank.slice(0, 5) }))
  await expect(page.locator('#modal-root')).toContainText(/Xuất đề|PDF|Word/i, { timeout: 8000 })
  expect(await page.evaluate(() => !!window.LabExport.buildPaper)).toBe(true)
  expect(errors).toEqual([])
})

test('Quiz AI → "Đấu trực tiếp": nạp live.js rồi chuyển sang #/live/host', async ({ page, errors }) => {
  const quiz = { id: 'aiq_e2e2', title: 'Quiz Live', createdAt: 1700000000000, sourceLabel: 't', keyPoints: [],
    questions: [{ id: 'aiq_e2e2_1', type: 'multiple_choice', subject: 'General', grade: 11, topic: 'Q', level: 'Nhận biết', question: 'Hai nhân hai?', options: { A: '2', B: '3', C: '4', D: '5' }, correctAnswer: 'C', explanation: 'x' }] }
  await openApp(page, '#/ai-quiz/aiq_e2e2', { extra: { labluyen_aiquiz_guest: [quiz] } })
  await settle(page)
  await page.locator('#quiz-live').click()
  await page.waitForFunction(() => location.hash.startsWith('#/live/host'))
  await settle(page)
  expect(await page.evaluate(() => !!window.LabLive)).toBe(true)
  expect(errors).toEqual([])
})

test.describe('offline sau khi cài service worker', () => {
  test.use({ serviceWorkers: 'allow' })
  // Mất mạng thật: đi qua một cổng trung gian rồi đóng hẳn cổng đó. Không dùng context.setOffline vì trên Firefox,
  // kết hợp với context.route, nó chặn yêu cầu trước khi service worker kịp trả lời.
  let gate, origin
  const sockets = new Set()
  test.beforeEach(async ({ baseURL }) => {
    const up = new URL(baseURL)
    gate = http.createServer((req, res) => {
      const r = http.request({ host: up.hostname, port: up.port || 80, path: req.url, method: req.method, headers: req.headers }, (x) => { res.writeHead(x.statusCode, x.headers); x.pipe(res) })
      r.on('error', () => res.destroy())
      req.pipe(r)
    })
    gate.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)) })
    await new Promise((ok) => gate.listen(0, ok))
    origin = `http://localhost:${gate.address().port}`
  })
  const cut = () => { gate.close(); for (const s of sockets) s.destroy() }
  test.afterEach(cut)

  test('mô-đun nạp lười dùng được khi mất mạng', async ({ page, errors }) => {
    await prepare(page, { extra: { labluyen_sw: '1' } })
    await page.goto(`${origin}/index.html#/`)
    await settle(page)
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    // chờ PRECACHE xong
    await page.waitForFunction(async () => { const ks = await caches.keys(); const k = ks.find((x) => x.startsWith('labluyen-static-')); if (!k) return false; const c = await caches.open(k); return (await c.keys()).length > 40 }, null, { timeout: 30000 })
    await page.reload() // lần tải sau khi SW kích hoạt → trang được SW kiểm soát
    await settle(page)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    cut()
    for (const [hash, re] of [['#/stats', /Thống kê/i], ['#/about', /LabLuyen|Giới thiệu/i], ['#/profile', /Nhiệm vụ|Thành tích/i], ['#/live', /Live|Arena|phòng/i], ['#/check-ai', /Bắt lỗi AI/]]) {
      await page.evaluate((h) => { location.hash = h }, hash)
      await settle(page)
      await expect(page.locator('#view')).toContainText(re)
    }
    expect(errors).toEqual([])
  })
})

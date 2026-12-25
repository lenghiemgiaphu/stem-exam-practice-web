// E.2 — chỉ chạy khi server được build với CSP_ENFORCE=1 và đặt E2E_CSP=1: duyệt các trang chính, không được có vi phạm CSP do CHÍNH ứng dụng gây ra.
// (Mạng ngoài bị chặn trong fixture nên không kiểm được việc tải thật từ CDN — xem docs/CSP.md, mục "Kiểm tra thủ công trên miền thật".)
import { test, expect, prepare } from './fixtures.mjs'
test.skip(!process.env.E2E_CSP, 'Cần E2E_CSP=1 và server chạy với CSP_ENFORCE=1')

// Lưu ý: KHÔNG dùng page.waitForFunction ở đây — Playwright thực thi nó bằng eval và sẽ tự gây vi phạm 'unsafe-eval' dưới CSP chặn.
async function open(page, hash, theme) {
  await prepare(page, { theme })
  await page.goto(`/index.html${hash}`)
  await expect.poll(() => page.evaluate(() => !!window.LabApp && (document.querySelector('#view')?.innerHTML.length || 0) > 80 && !document.querySelector('#view [aria-busy="true"]')), { timeout: 15000 }).toBe(true)
  await page.waitForTimeout(150)
}

const ROUTES = ['#/', '#/bank', '#/exams', '#/stats', '#/live', '#/ai-quiz', '#/about', '#/privacy', '#/profile', '#/mistakes', '#/builder', '#/plan', '#/flashcards', '#/check-ai']
test('header CSP là chế độ chặn và đủ chỉ thị', async ({ request }) => {
  for (const url of ['/', '/index.html']) {
    const r = await request.get(url)
    const h = r.headers()
    expect(h['content-security-policy-report-only']).toBeUndefined()
    expect(h['content-security-policy']).toContain("default-src 'self'")
    expect(h['content-security-policy']).toContain('frame-src https://*.firebaseapp.com')
  }
})
test('không có vi phạm CSP khi duyệt trang chính (sáng/tối, có tương tác)', async ({ page, errors }) => {
  const violations = []
  page.on('console', (m) => { const t = m.text(); if (/Content Security Policy|violates the following|Refused to/i.test(t)) violations.push(t.slice(0, 220)) })
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window.__csp = (window.__csp || []).concat(`${e.violatedDirective} ${e.blockedURI} @${(e.sourceFile || '').split('/').pop()}:${e.lineNumber} «${(e.sample || '').slice(0, 60)}»`))))
  for (const theme of ['light', 'dark']) {
    for (const hash of ROUTES) {
      await open(page, hash, theme)
      const v = await page.evaluate(() => window.__csp || [])
      // bỏ qua các host đã nằm trong danh sách cho phép nhưng bị fixture chặn ở tầng mạng (không phải vi phạm CSP)
      for (const x of v) violations.push(`${hash} ${x}`)
    }
  }
  await page.goto('/'); await expect(page.locator('h1')).toBeVisible()
  expect(violations).toEqual([])
  expect(errors).toEqual([])
})

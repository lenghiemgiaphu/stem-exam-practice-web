// Fixture dùng chung: chặn mạng ngoài (KaTeX/Firebase/Fonts) để kết quả ổn định, gom lỗi JS, tiện ích gieo dữ liệu.
import { test as base, expect } from '@playwright/test'

export { expect }

export const test = base.extend({
  // pageerrors: mảng lỗi JS chưa bắt (kiểm ở cuối mỗi test bằng expectNoErrors)
  errors: async ({}, use) => { await use([]) },
  context: async ({ context }, use) => {
    await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await use(context)
  },
  page: async ({ page, errors }, use) => {
    page.on('pageerror', (e) => errors.push(String(e && e.message ? e.message : e)))
    await use(page)
  },
})

export const GUEST_PROFILE = { v: 1, grade: 11, focusSubjects: [], examDate: null, dailyGoal: 20, createdAt: 1700000000000, skipped: true }

/** Đặt trước khi trang chạy: bỏ qua onboarding, chọn giao diện sáng/tối. */
export async function prepare(page, { theme = 'light', extra = {} } = {}) {
  await page.addInitScript(
    ({ theme, profile, extra }) => {
      try {
        if (!sessionStorage.getItem('__e2e_seeded')) {
          localStorage.setItem('labluyen_theme', theme)
          localStorage.setItem('labluyen_profile_guest', JSON.stringify(profile))
          localStorage.setItem('labluyen_home_intro', '1')
          for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
          sessionStorage.setItem('__e2e_seeded', '1')
        }
      } catch (_) {}
    },
    { theme, profile: GUEST_PROFILE, extra },
  )
}

export async function openApp(page, hash = '#/', opts) {
  await prepare(page, opts)
  await page.goto(`/index.html${hash}`)
  await page.waitForFunction(() => !!window.LabApp && !!document.querySelector('#view') && document.querySelector('#view').innerHTML.length > 50)
}

/** Chờ router dựng xong trang (kể cả mô-đun nạp lười): #view có nội dung và không còn "Đang tải…". */
export async function settle(page) {
  await page.waitForFunction(() => {
    const v = document.querySelector('#view')
    return v && v.innerHTML.length > 80 && !v.querySelector('[aria-busy="true"]')
  })
  await page.waitForTimeout(150)
}

/** Gieo n bài luyện tập vào lịch sử bằng câu hỏi thật. wrong = số câu cố ý sai trong mỗi bài. */
export async function seedHistory(page, { attempts = 1, count = 6, wrong = 2, subject } = {}) {
  return page.evaluate(
    ({ attempts, count, wrong, subject }) => {
      const bank = questionBank.filter((q) => (!subject || q.subject === subject) && q.type === 'multiple_choice' && q.options && q.correctAnswer)
      const out = []
      for (let a = 0; a < attempts; a++) {
        const qs = bank.slice(a * count, a * count + count)
        const answers = {}
        qs.forEach((q, i) => {
          const keys = Object.keys(q.options)
          answers[q.id] = i < wrong ? keys.find((k) => k !== q.correctAnswer) : q.correctAnswer
        })
        const correct = qs.length - wrong
        const id = `e2e_${Date.now()}_${a}`
        window.LabApp.Store.add({
          id, type: 'practice', title: `E2E ${a + 1}`, createdAt: Date.now() - (attempts - a) * 60000,
          durationSec: 0, spentSec: 120, times: {}, questionIds: qs.map((q) => q.id), answers,
          total: qs.length, correct, score: Math.round((correct / qs.length) * 100) / 10, accuracy: correct / qs.length,
        })
        out.push({ id, qids: qs.map((q) => q.id), wrongIds: qs.slice(0, wrong).map((q) => q.id) })
      }
      return out
    },
    { attempts, count, wrong, subject },
  )
}

export const ROUTES = [
  '#/', '#/bank', '#/exams', '#/history', '#/review', '#/stats', '#/ai-quiz', '#/live', '#/about', '#/profile',
  '#/mistakes', '#/flashcards', '#/plan', '#/builder', '#/privacy', '#/check-ai',
]

/** Bấm radio/chip nằm trong <label> bằng toạ độ chuột thật (locator.click() báo timeout vì input bị ẩn). */
export async function clickChoice(page, name, value) {
  const el = page.locator(`input[name="${name}"][value="${value}"]`)
  const box = await el.evaluate((e) => { const r = (e.closest('label') || e).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await page.mouse.click(box.x, box.y)
  await expect(el).toBeChecked()
}

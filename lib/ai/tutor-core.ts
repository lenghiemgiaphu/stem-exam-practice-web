/**
 * Phần THUẦN của gia sư AI nâng cao (mức giải thích, gợi ý hỏi tiếp, đọc luồng SSE) — không phụ thuộc gói
 * nên test được bằng `node --test`. Tương thích ngược: không có `level`/`suggest` thì prompt giống hệt trước đây.
 */

export type TutorLevel = 'basic' | 'normal' | 'deep'
export const TUTOR_LEVELS: readonly TutorLevel[] = ['basic', 'normal', 'deep']

/** Dòng chỉ dẫn thêm vào system prompt theo mức giải thích. `normal`/không có → không thêm gì (giữ nguyên hành vi cũ). */
export function levelInstruction(level?: TutorLevel | null): string[] {
  if (level === 'basic') {
    return [
      'MỨC GIẢI THÍCH: ĐƠN GIẢN. Hãy giải thích như đang giảng cho học sinh lớp 8: dùng từ ngữ dễ hiểu, ví dụ đời thường, tránh thuật ngữ khi không cần (nếu phải dùng thì giải nghĩa ngay), mỗi bước chỉ một ý ngắn.',
    ]
  }
  if (level === 'deep') {
    return [
      'MỨC GIẢI THÍCH: CHUYÊN SÂU. Hãy nêu kiến thức nền (định nghĩa, định lý, công thức và điều kiện áp dụng), lý do bản chất của từng bước, các cách giải khác nếu có, lỗi sai thường gặp, và liên hệ với kiến thức liên quan. Vẫn trình bày có cấu trúc, không dài dòng.',
    ]
  }
  return []
}

export const SUGGEST_MARKER = 'GỢI Ý:'
export const MAX_SUGGESTIONS = 3
export const MAX_SUGGESTION_LEN = 60

export function suggestInstruction(): string[] {
  return [
    `Sau khi trả lời xong, thêm ĐÚNG MỘT dòng cuối cùng có dạng: ${SUGGEST_MARKER} câu hỏi 1 | câu hỏi 2 | câu hỏi 3 — là ${MAX_SUGGESTIONS} câu học sinh có thể hỏi tiếp, mỗi câu dưới ${MAX_SUGGESTION_LEN} ký tự, viết ở ngôi thứ nhất (ví dụ "Cho mình ví dụ tương tự"), không đánh số, không dùng LaTeX. Không viết gì sau dòng này.`,
  ]
}

/** Làm sạch phần sau dấu hiệu GỢI Ý: tối đa 3 chuỗi ≤60 ký tự, không trùng, không rỗng. */
export function parseSuggestions(raw: string): string[] {
  const body = String(raw ?? '').replace(/^[\s\S]*?G[ỢO]I\s*[YÝ]\s*[*_]*:/iu, '')
  const out: string[] = []
  for (const part of body.split(/\||\n|•/)) {
    const s = part
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/^[\s>*_#"'“”‘’•–—-]+|[\s*_"'“”‘’]+$/g, '')
      .replace(/^\d{1,2}[.)]\s+/, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!s || s.length > MAX_SUGGESTION_LEN || !/[A-Za-z\u00C0-\u1EF9]/.test(s) || /https?:\/\//i.test(s)) continue
    if (out.some((x) => x.toLowerCase() === s.toLowerCase())) continue
    out.push(s)
    if (out.length >= MAX_SUGGESTIONS) break
  }
  return out
}

const MARKER_RE = /(?:^|\n)[ \t*_#>-]*GỢI Ý\s*[*_]*:/iu

/** Tách câu trả lời đầy đủ (không stream) thành { answer, suggestions }. Không có dấu hiệu → suggestions = []. */
export function splitSuggestions(text: string): { answer: string; suggestions: string[] } {
  const t = String(text ?? '').normalize('NFC')
  const m = MARKER_RE.exec(t)
  if (!m) return { answer: t.trim(), suggestions: [] }
  return { answer: t.slice(0, m.index).trim(), suggestions: parseSuggestions(t.slice(m.index)) }
}

/**
 * Bộ lọc cho luồng: chuyển tiếp văn bản nhưng giữ lại phần đuôi đủ dài để không rò dòng "GỢI Ý:" ra cho người học
 * (dấu hiệu có thể bị cắt giữa hai mảnh). Dùng: push(chunk) → chuỗi an toàn để gửi; end() → { tail, answer, suggestions }.
 */
export class SuggestionFilter {
  private buf = ''
  private emitted = 0
  private cut = -1
  private static readonly HOLD = 24

  push(chunk: string): string {
    this.buf += String(chunk ?? '').normalize('NFC')
    if (this.cut < 0) {
      const m = MARKER_RE.exec(this.buf)
      if (m) this.cut = m.index
    }
    const safeEnd = this.cut >= 0 ? this.cut : Math.max(this.emitted, this.buf.length - SuggestionFilter.HOLD)
    if (safeEnd <= this.emitted) return ''
    const out = this.buf.slice(this.emitted, safeEnd)
    this.emitted = safeEnd
    return out
  }

  end(): { tail: string; answer: string; suggestions: string[] } {
    const { answer, suggestions } = splitSuggestions(this.buf)
    const end = this.cut >= 0 ? this.cut : this.buf.length
    return { tail: this.buf.slice(this.emitted, end), answer, suggestions }
  }
}

/** Đọc bộ đệm SSE: trả về các khối `data:` đã hoàn chỉnh và phần dư chưa đủ một sự kiện. */
export function parseSseBuffer(buffer: string): { events: string[]; rest: string } {
  const text = buffer.replace(/\r\n/g, '\n')
  const parts = text.split('\n\n')
  const rest = parts.pop() ?? ''
  const events: string[] = []
  for (const block of parts) {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).replace(/^ /, ''))
      .join('\n')
    if (data) events.push(data)
  }
  return { events, rest }
}

export const sseEvent = (payload: unknown) => `data: ${JSON.stringify(payload)}\n\n`

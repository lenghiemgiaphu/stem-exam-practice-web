#!/usr/bin/env node
// Đo JS ĐỒNG BỘ (gzip -9) mà public/index.html nạp lúc khởi động: mọi <script src> cục bộ KHÔNG async.
// (script defer cũng tính vì vẫn tải trước khi trang tương tác). Dùng: node scripts/measure-js.mjs [--json] [--budget=KB]
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')
const html = readFileSync(join(pub, 'index.html'), 'utf8')
const args = process.argv.slice(2)
const budgetArg = args.find((a) => a.startsWith('--budget='))
const budgetKb = budgetArg ? Number(budgetArg.split('=')[1]) : null

const rows = []
for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
  const attrs = m[1]
  const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs)
  if (!src) continue
  if (/^(https?:)?\/\//i.test(src[1])) continue // CDN: không tính
  if (/\basync\b/i.test(attrs)) continue
  const file = src[1].split('?')[0].replace(/^\//, '')
  const buf = readFileSync(join(pub, file))
  rows.push({ file, raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length })
}
const total = rows.reduce((a, r) => a + r.gzip, 0)
const totalRaw = rows.reduce((a, r) => a + r.raw, 0)
const kb = (n) => (n / 1024).toFixed(1)

if (args.includes('--json')) {
  console.log(JSON.stringify({ totalGzipKB: +kb(total), totalRawKB: +kb(totalRaw), files: rows }, null, 2))
} else {
  for (const r of [...rows].sort((a, b) => b.gzip - a.gzip)) console.log(`${r.file.padEnd(22)} ${kb(r.raw).padStart(8)} KB raw  ${kb(r.gzip).padStart(7)} KB gzip`)
  console.log(`${'TỔNG (' + rows.length + ' tệp)'.padEnd(22)} ${kb(totalRaw).padStart(8)} KB raw  ${kb(total).padStart(7)} KB gzip`)
  const data = rows.filter((r) => /^data/.test(r.file)).reduce((a, r) => a + r.gzip, 0)
  console.log(`  trong đó dữ liệu câu hỏi (data*.js): ${kb(data)} KB gzip; mã ứng dụng: ${kb(total - data)} KB gzip`)
}
if (budgetKb != null) {
  const ok = total / 1024 <= budgetKb
  console.log(ok ? `✓ Trong ngân sách ${budgetKb} KB` : `✗ VƯỢT ngân sách ${budgetKb} KB (+${kb(total - budgetKb * 1024)} KB)`)
  process.exit(ok ? 0 : 1)
}

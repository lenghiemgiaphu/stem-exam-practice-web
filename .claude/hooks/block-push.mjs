// PreToolUse: chặn mọi lệnh đẩy mã / phát hành lên remote. Lỗi đọc đầu vào => CHẶN (fail-closed).
const deny = (why) => {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why },
  }))
  process.exit(0)
}
let raw = ''
for await (const chunk of process.stdin) raw += chunk
let command
try { command = JSON.parse(raw).tool_input.command } catch {}
if (typeof command !== 'string') deny('Hook không đọc được lệnh nên chặn để an toàn.')

// Bỏ dấu nháy/ngoặc/dấu nối dòng để nhìn xuyên qua: bash -c "git push", & 'git' push, $(git push)
const words = command.replace(/[\\`]\r?\n/g, ' ').replace(/["'`(){}\[\],]/g, ' ').replace(/([;&|\n])/g, ' $1 ').split(/[^\S\n]+/).filter(Boolean)
const TAKES_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--super-prefix', '--config-env'])
const isBin = (w, name) => new RegExp(`(^|[\\\\/])${name}(\\.exe|\\.cmd)?$`, 'i').test(w)
for (let i = 0; i < words.length; i++) {
  if (isBin(words[i], 'git')) {
    let j = i + 1
    while (j < words.length && words[j].startsWith('-')) j += TAKES_VALUE.has(words[j]) ? 2 : 1
    const sub = (words[j] || '').toLowerCase()
    if (sub === 'push' || sub === 'send-pack') deny('Quy tắc dự án: Claude không được git push. Hãy in 2–3 dòng lệnh Git để chủ dự án tự chạy.')
    if (sub === 'config' && /alias\./i.test(words.slice(j, j + 6).join(' '))) deny('Không tạo alias Git từ Claude (có thể che lệnh push).')
  }
  if (isBin(words[i], 'gh')) {
    const [a, b] = [words[i + 1], words[i + 2]].map((w) => (w || '').toLowerCase())
    if (['release', 'api', 'workflow'].includes(a) || (a === 'pr' && ['create', 'merge'].includes(b)) || (a === 'repo' && b === 'sync'))
      deny('Quy tắc dự án: không tạo release/PR hay ghi lên GitHub từ Claude.')
  }
}

// Hook chặn git push của Claude Code (.claude/hooks/block-push.mjs) và lớp thứ hai .githooks/pre-push.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./helpers/load-app.mjs";

const HOOK = path.join(ROOT, ".claude/hooks/block-push.mjs");
const run = (input) => {
  const r = spawnSync(process.execPath, [HOOK], { input, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "none";
};
const decide = (command) => run(JSON.stringify({ tool_name: "Bash", tool_input: { command } }));

test("chặn mọi cách viết git push thường gặp và lệnh ghi lên GitHub", () => {
  for (const c of [
    "git push", "git push origin main --tags", "git -C . push", "git -c push.default=current push origin main", "git --no-pager push",
    "cd x && git push", "git status;git push", "git add .\ngit push", 'bash -c "git push"', "& 'C:\\Program Files\\Git\\cmd\\git.exe' push",
    "git.exe push", "git `\n push", "git send-pack origin", "git config alias.p push", "gh release create v1", "gh pr create",
  ]) assert.equal(decide(c), "deny", c);
});

test("không chặn lệnh Git/kiểm tra bình thường", () => {
  for (const c of ["git status", "git stash push -m x", 'git commit -m "feat: push notification"', "git log --oneline", "pnpm test", "git diff -- public/push.js", "git tag -l", "gh pr view 3"])
    assert.equal(decide(c), "none", c);
});

test("đầu vào hỏng hoặc thiếu lệnh → chặn (fail-closed)", () => {
  assert.equal(run("không phải json"), "deny");
  assert.equal(run(JSON.stringify({ tool_input: {} })), "deny");
});

test("settings.json gắn hook cho cả Bash lẫn PowerShell và có deny cho cả hai", () => {
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude/settings.json"), "utf8"));
  const [entry] = s.hooks.PreToolUse;
  for (const t of ["Bash", "PowerShell"]) assert.ok(entry.matcher.split("|").includes(t), t);
  assert.ok(s.permissions.deny.includes("Bash(git push *)") && s.permissions.deny.includes("PowerShell(git push *)"));
});

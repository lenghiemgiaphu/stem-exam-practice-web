// Nạp app + game + p7.js (+ các mô-đun P7 khác) trong vm với DOM giả.
import vm from "node:vm";
import { webcrypto } from "node:crypto";
import { createContext, runFile, DATA_FILES } from "./load-app.mjs";
import { makeClock } from "./load-game.mjs";

export function loadP7(files = ["p7.js"], { now = "2025-03-03T09:00:00", uid = null } = {}) {
  const clock = makeClock(now);
  const ctx = createContext({ Date: clock.FakeDate, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array, Blob, File: class {}, MutationObserver: class { observe() {} disconnect() {} } });
  if (uid) ctx.Auth.user = { uid, name: "Tester" };
  DATA_FILES.forEach((f) => runFile(ctx, f));
  runFile(ctx, "app.js");
  runFile(ctx, "game.js");
  runFile(ctx, "game-ui.js");
  files.forEach((f) => runFile(ctx, f));
  return { ctx, clock, App: ctx.window.LabApp, P: ctx.window.LabP7, Game: ctx.window.LabGame, storage: ctx.localStorage, get: (e) => vm.runInContext(e, ctx) };
}

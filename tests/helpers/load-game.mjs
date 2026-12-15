// Nạp app.js + game.js trong vm với đồng hồ giả (Date) để kiểm thử streak/băng/nhiệm vụ.
import { loadApp } from "./load-app.mjs";

export function makeClock(startIso) {
  const state = { now: new Date(startIso).getTime() };
  const Real = Date;
  class FakeDate extends Real {
    constructor(...args) {
      if (args.length === 0) super(state.now);
      else super(...args);
    }
    static now() { return state.now; }
  }
  return { state, FakeDate, set: (iso) => (state.now = new Real(iso).getTime()) };
}

export function loadGame(startIso = "2025-01-10T09:00:00") {
  const clock = makeClock(startIso);
  // loadApp tạo context riêng; Date giả được đưa vào qua createContext extra → cần nạp thủ công
  return { clock, ...loadWithClock(clock) };
}

import { createContext, runFile, DATA_FILES } from "./load-app.mjs";
import vm from "node:vm";
function loadWithClock(clock) {
  const ctx = createContext({ Date: clock.FakeDate });
  DATA_FILES.forEach((f) => runFile(ctx, f));
  runFile(ctx, "app.js");
  runFile(ctx, "game.js");
  runFile(ctx, "game-ui.js");
  return { ctx, App: ctx.window.LabApp, Game: ctx.window.LabGame, storage: ctx.localStorage, get: (e) => vm.runInContext(e, ctx) };
}

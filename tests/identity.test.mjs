// P9.2 — tấn công giả mạo danh tính: khai uid của người khác phải bị chặn, kể cả khi KHÔNG gửi token.
import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { importTs } from "./helpers/load-ts.mjs";

globalThis.crypto ??= webcrypto;
const { checkIdentity } = await importTs(["lib/quiz/errors.ts", "lib/analytics/firebase-token.ts", "lib/analytics/identity.ts"]);

const PROJECT = "labluyen-test";
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const pair = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await webcrypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1", use: "sig", alg: "RS256" };

async function tokenFor(uid, over = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: "RS256", kid: "k1", typ: "JWT" })}.${enc({ aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: uid, iat: now - 60, auth_time: now - 60, exp: now + 3600, ...over })}`;
  const sig = await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString("base64url")}`;
}
const req = (token) => new Request("http://localhost/api", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} });
const rejects = (promise, status) => assert.rejects(promise, (e) => e.status === status);

const realFetch = globalThis.fetch;
test.beforeEach(() => {
  process.env.FIREBASE_PROJECT_ID = PROJECT;
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "max-age=3600" } });
});
test.after(() => {
  delete process.env.FIREBASE_PROJECT_ID;
  globalThis.fetch = realFetch;
});

test("khai uid mà không gửi token → 401 (lỗ hổng trước P9: được đi tiếp)", () => rejects(checkIdentity(req(), "nan-nhan"), 401));

test("token của người khác → 403; token hết hạn hoặc rác → 401", async () => {
  await rejects(checkIdentity(req(await tokenFor("ke-tan-cong")), "nan-nhan"), 403);
  await rejects(checkIdentity(req(await tokenFor("nan-nhan", { exp: 1 })), "nan-nhan"), 401);
  await rejects(checkIdentity(req("a.b.c"), "nan-nhan"), 401);
});

test("đúng chủ → verified; khách → đi tiếp nhưng không verified", async () => {
  assert.deepEqual(await checkIdentity(req(await tokenFor("hoc-sinh")), "hoc-sinh"), { verified: true, uid: "hoc-sinh" });
  assert.deepEqual(await checkIdentity(req(), "anon_00000000-0000-4000-8000-000000000000"), { verified: false, uid: null });
});

test("server thiếu FIREBASE_PROJECT_ID → không tin uid nào, kể cả có token", async () => {
  delete process.env.FIREBASE_PROJECT_ID;
  await rejects(checkIdentity(req(await tokenFor("hoc-sinh")), "hoc-sinh"), 401);
});

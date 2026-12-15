import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { importTs } from "./helpers/load-ts.mjs";

globalThis.crypto ??= webcrypto;
const { verifyFirebaseIdToken } = await importTs(["lib/analytics/firebase-token.ts"]);

const PROJECT = "labluyen-demo";
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const enc = (o) => b64u(JSON.stringify(o));
const NOW = 1_800_000_000;

const pair = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const other = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await webcrypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1", use: "sig", alg: "RS256" };
const getKey = async (kid) => (kid === "k1" ? jwk : null);

async function sign(payload, { header = { alg: "RS256", kid: "k1", typ: "JWT" }, key = pair.privateKey } = {}) {
  const head = enc(header), body = enc(payload);
  const sig = await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}
const good = (over = {}) => ({ aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: "uid123", iat: NOW - 60, auth_time: NOW - 60, exp: NOW + 3600, ...over });
const verify = (t, o = {}) => verifyFirebaseIdToken(t, { projectId: PROJECT, now: NOW, getKey, ...o });

test("token hợp lệ → ok + uid", async () => {
  const r = await verify(await sign(good()));
  assert.equal(r.ok, true); assert.equal(r.uid, "uid123");
});

test("từ chối: sai chữ ký, hết hạn, sai aud, sai iss, iat ở tương lai, thiếu sub", async () => {
  assert.equal((await verify(await sign(good(), { key: other.privateKey }))).reason, "signature");
  assert.equal((await verify(await sign(good({ exp: NOW - 1 })))).reason, "expired");
  assert.equal((await verify(await sign(good({ exp: NOW })))).reason, "expired");
  assert.equal((await verify(await sign(good({ aud: "project-khac" })))).reason, "aud");
  assert.equal((await verify(await sign(good({ iss: "https://securetoken.google.com/khac" })))).reason, "iss");
  assert.equal((await verify(await sign(good({ iat: NOW + 3600 })))).reason, "future");
  assert.equal((await verify(await sign(good({ auth_time: NOW + 3600 })))).reason, "future");
  assert.equal((await verify(await sign(good({ sub: "" })))).reason, "sub");
  assert.equal((await verify(await sign(good({ sub: undefined })))).reason, "sub");
});

test("từ chối: payload bị sửa sau khi ký (đổi uid), alg=none / HS256, kid lạ, token rác", async () => {
  const t = await sign(good());
  const [h, , s] = t.split(".");
  const forged = `${h}.${enc(good({ sub: "admin" }))}.${s}`;
  assert.equal((await verify(forged)).reason, "signature");
  assert.equal((await verify(await sign(good(), { header: { alg: "none", kid: "k1" } }))).reason, "alg");
  assert.equal((await verify(await sign(good(), { header: { alg: "HS256", kid: "k1" } }))).reason, "alg");
  assert.equal((await verify(`${enc({ alg: "none" })}.${enc(good())}.`)).reason, "malformed");
  assert.equal((await verify(await sign(good(), { header: { alg: "RS256", kid: "khong-co" } }))).reason, "no-key");
  assert.equal((await verify(await sign(good(), { header: { alg: "RS256" } }))).reason, "kid");
  for (const junk of ["", "abc", "a.b", "a.b.c.d", "!!!.@@@.###", "x".repeat(9000), null, undefined, 42]) assert.equal((await verify(junk)).ok, false);
});

test("lệch đồng hồ nhỏ được chấp nhận; getKey lỗi không làm ném ngoại lệ", async () => {
  assert.equal((await verify(await sign(good({ iat: NOW + 120 })))).ok, true);
  const r = await verify(await sign(good()), { getKey: async () => { throw new Error("mạng"); } });
  assert.deepEqual({ ok: r.ok, reason: r.reason }, { ok: false, reason: "no-key" });
});

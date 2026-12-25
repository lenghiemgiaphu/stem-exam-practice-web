import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { importTs } from "./helpers/load-ts.mjs";

const S = await importTs(["lib/quiz/errors.ts", "lib/quiz/safe-fetch.ts"]);

test("isPrivateIp: chặn loopback, riêng tư, link-local/metadata cloud, CGNAT, IPv6 bọc IPv4, chuỗi lạ", () => {
  for (const ip of ["127.0.0.1", "127.8.8.8", "10.0.0.1", "172.16.5.4", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "[::1]", "fe80::1%eth0", "ff02::1", "không-phải-ip", "", "999.1.1.1", "1.2.3"]) {
    assert.equal(S.isPrivateIp(ip), true, ip);
  }
});

test("isPrivateIp (P17): dạng IPv4 nhúng kiểu cũ ::a.b.c.d và SIIT, dải tài liệu mới", () => {
  for (const ip of ["::7f00:1", "::127.0.0.1", "::a9fe:a9fe", "::ffff:0:7f00:1", "::ffff:0:169.254.169.254", "3fff::1"]) assert.equal(S.isPrivateIp(ip), true, ip);
  assert.equal(S.isPrivateIp("::ffff:8.8.8.8"), false);
});

test("isPrivateIp: cho phép địa chỉ công cộng", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1", "172.15.255.255", "2606:4700:4700::1111", "2001:4860:4860::8888"]) assert.equal(S.isPrivateIp(ip), false, ip);
});

test("fetchPublicPage mặc định: từ chối URL nguy hiểm trước khi kết nối", async () => {
  const f = S.fetchPublicPage;
  for (const url of ["ftp://example.com/x", "file:///etc/passwd", "http://user:pass@example.com/", "http://example.com:8080/", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data/", "http://[::ffff:127.0.0.1]/", "không phải url"]) {
    await assert.rejects(() => f(url), (e) => e.status === 400, url);
  }
});

function server(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler).listen(0, "127.0.0.1", () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }));
  });
}
const allowLocal = { isBlocked: () => false, allowPort: () => true };

test("chuyển hướng: đi theo tối đa vài lần, quá nhiều → 502; redirect tới địa chỉ bị chặn → 400", async () => {
  let hops = 0;
  const { srv, base } = await server((req, res) => {
    if (req.url === "/ok") { res.writeHead(200, { "content-type": "text/html" }); return res.end("<html><body><p>Xin chào</p></body></html>"); }
    if (req.url === "/one") { res.writeHead(302, { location: "/ok" }); return res.end(); }
    if (req.url === "/loop") { hops++; res.writeHead(302, { location: "/loop" }); return res.end(); }
    if (req.url === "/to-meta") { res.writeHead(302, { location: "http://169.254.169.254/latest/" }); return res.end(); }
    res.writeHead(404); res.end();
  });
  try {
    const f = S.createPageFetcher(allowLocal);
    const page = await f(`${base}/one`);
    assert.ok(page.html.includes("Xin chào")); assert.ok(page.finalUrl.endsWith("/ok"));
    await assert.rejects(() => f(`${base}/loop`), (e) => e.status === 502);
    assert.ok(hops <= 6, `đã theo ${hops} lần chuyển hướng`);
    // chặn theo mặc định cho địa chỉ metadata dù máy chủ thử redirect tới đó
    const strict = S.createPageFetcher({ ...allowLocal, isBlocked: (a) => S.isPrivateIp(a) && a !== "127.0.0.1" });
    await assert.rejects(() => strict(`${base}/to-meta`), (e) => e.status === 400);
  } finally { srv.close(); }
});

test("nội dung không phải HTML / mã lỗi HTTP bị từ chối với thông báo thân thiện", async () => {
  const { srv, base } = await server((req, res) => {
    if (req.url === "/pdf") { res.writeHead(200, { "content-type": "application/pdf" }); return res.end("%PDF"); }
    res.writeHead(500); res.end("lỗi");
  });
  try {
    const f = S.createPageFetcher(allowLocal);
    await assert.rejects(() => f(`${base}/pdf`), (e) => e.status === 400 && /PDF/.test(e.message));
    await assert.rejects(() => f(`${base}/x`), (e) => e.status === 502);
  } finally { srv.close(); }
});

// Đồng bộ hai thiết bị (P9.3, mục 2.2). Mỗi test mô tả hành vi ĐÚNG, nên test đỏ nghĩa là sync.js đang có lỗi đó.
// Đồng hồ hai máy khớp nhau và mạng không mất gói: lỗi nằm ở logic, không phải ở môi trường.
import test from "node:test";
import assert from "node:assert/strict";
import { keyOf, makeCloud, makeTime, openDevice } from "./helpers/load-sync.mjs";

/** Hai máy cùng tài khoản, đã đồng bộ xong một bài chung tên "goc". */
async function twoDevices() {
  const cloud = makeCloud();
  const time = makeTime();
  const phone = await openDevice(cloud, time);
  const baseXp = phone.submit("goc");
  await phone.runTimers();
  const laptop = await openDevice(cloud, time);
  assert.deepEqual([...laptop.historyIds()], ["goc"], "điều kiện đầu: máy thứ hai phải thấy bài chung");
  assert.equal(laptop.xp(), baseXp);
  return { cloud, time, phone, laptop, baseXp };
}
/** Đồng bộ luân phiên nhiều lượt: nếu hệ có khả năng hội tụ thì từng này lượt là quá đủ. */
async function syncRounds(devices, rounds = 4) {
  for (let i = 0; i < rounds; i++) for (const d of devices) await d.sync();
}
const cloudIds = (cloud) => cloud.value("history").map((a) => a.id).sort();

test("đối chứng: máy offline nộp bài SAU máy kia thì lịch sử vẫn gộp đủ", async () => {
  const { cloud, phone, laptop } = await twoDevices();
  phone.goOffline();
  laptop.submit("laptop-1");
  await laptop.runTimers();
  phone.submit("phone-1");
  await phone.goOnline();
  await syncRounds([laptop, phone]);
  assert.deepEqual(cloudIds(cloud), ["goc", "laptop-1", "phone-1"]);
});

test("máy offline nộp bài TRƯỚC, có mạng lại sau: không được xóa bài của máy kia", async () => {
  const { cloud, time, phone, laptop } = await twoDevices();
  phone.goOffline();
  phone.submit("phone-1");
  laptop.submit("laptop-1");
  await laptop.runTimers();
  assert.deepEqual(cloudIds(cloud), ["goc", "laptop-1"], "bài của laptop đã lên đám mây");

  await phone.goOnline();
  await syncRounds([laptop, phone]);
  const thirdDevice = await openDevice(cloud, time);
  assert.deepEqual([...thirdDevice.historyIds()], ["goc", "laptop-1", "phone-1"]);
});

test("hai máy cùng mở và đều có mạng: bài nộp sau không được ghi đè bài nộp trước", async () => {
  const { cloud, phone, laptop } = await twoDevices();
  phone.submit("phone-1");
  await phone.runTimers();
  laptop.submit("laptop-1");
  await laptop.runTimers();
  assert.deepEqual(cloudIds(cloud), ["goc", "laptop-1", "phone-1"]);
});

test("XP kiếm trên hai máy phải được cộng dồn", async () => {
  // Cùng trình tự với test đối chứng (lịch sử gộp đủ), nên XP thiếu ở đây chỉ do cách gộp XP.
  const { phone, laptop, baseXp } = await twoDevices();
  phone.goOffline();
  const laptopXp = laptop.submit("laptop-1", 3);
  await laptop.runTimers();
  const phoneXp = phone.submit("phone-1", 2);
  await phone.goOnline();
  await syncRounds([laptop, phone]);
  const expected = baseXp + laptopXp + phoneXp;
  assert.deepEqual({ phone: phone.xp(), laptop: laptop.xp() }, { phone: expected, laptop: expected });
});

test("bài nộp đúng lúc lượt đẩy trước đang chờ máy chủ vẫn phải được đẩy lên", async () => {
  const { cloud, phone } = await twoDevices();
  let injected = false;
  cloud.beforeWrite = async (id) => {
    if (injected || id !== keyOf("history")) return;
    injected = true;
    phone.submit("nop-giua-chung");
  };
  phone.submit("nop-truoc");
  await phone.runTimers();
  await phone.sync();
  assert.ok(injected, "điều kiện của test: phải chen được bài vào giữa lượt ghi");
  assert.deepEqual(cloudIds(cloud), ["goc", "nop-giua-chung", "nop-truoc"]);
});

test("hồ sơ sửa khác nhau trên hai máy: sau khi đồng bộ, hai máy phải giống nhau", async () => {
  const { cloud, phone, laptop } = await twoDevices();
  phone.goOffline();
  laptop.goOffline();
  phone.write("profile", { dailyGoal: 10 });
  laptop.write("profile", { dailyGoal: 30 });
  await phone.goOnline();
  await laptop.goOnline();
  await syncRounds([phone, laptop]);
  assert.deepEqual(phone.read("profile"), laptop.read("profile"));
  assert.deepEqual(cloud.value("profile"), laptop.read("profile"));
});

test("máy nào có mạng lại trước cũng phải ra cùng một kết quả", async () => {
  const run = async (order) => {
    const { cloud, phone, laptop } = await twoDevices();
    phone.goOffline();
    laptop.goOffline();
    phone.submit("phone-1", 2);
    laptop.submit("laptop-1", 3);
    const devices = { phone, laptop };
    for (const name of order) await devices[name].goOnline();
    await syncRounds(order.map((name) => devices[name]));
    const view = (d) => ({ history: [...d.historyIds()], xp: d.xp() });
    return { cloud: cloudIds(cloud), phone: view(phone), laptop: view(laptop) };
  };
  const phoneFirst = await run(["phone", "laptop"]);
  const laptopFirst = await run(["laptop", "phone"]);
  assert.deepEqual(phoneFirst.phone, phoneFirst.laptop, "điện thoại có mạng trước: hai máy phải giống nhau");
  assert.deepEqual(laptopFirst.phone, laptopFirst.laptop, "laptop có mạng trước: hai máy phải giống nhau");
  assert.deepEqual(phoneFirst, laptopFirst, "thứ tự có mạng không được làm đổi kết quả");
});

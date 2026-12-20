import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

// 直接加载页面使用的选场逻辑。
const source = readFileSync(new URL("../src/utils/booking.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText;
const { changeSelection, quoteRange, stillAvailable, rangePrice, remainingSeconds } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const slots = [17, 18, 19, 20].map(hour => ({ start_time: `${hour}:00`, end_time: `${hour + 1}:00`, status: "available", price_cents: 12000 }));

const pick = (court_id, index) => ({ court_id, start_time: slots[index].start_time, end_time: slots[index].end_time });
test("同一块场地连续两小时合并为一场", () => {
  const first = changeSelection([], pick(1, 1), 120, 3).ranges;
  assert.deepEqual(changeSelection(first, pick(1, 2), 120, 3).ranges, [{ ...pick(1, 1), end_time: "20:00" }]);
});
test("可以倒序选时，再点一次取消对应时段", () => {
  const both = changeSelection([pick(1, 2)], pick(1, 1), 120, 3).ranges;
  assert.deepEqual(both, [{ ...pick(1, 1), end_time: "20:00" }]);
  assert.deepEqual(changeSelection(both, pick(1, 2), 120, 3).ranges, [pick(1, 1)]);
  assert.deepEqual(changeSelection([pick(1, 1)], pick(1, 1), 120, 3).ranges, []);
});
test("中间已有人订场时，前后两段分开保留", () => {
  const blocked = slots.map((slot, index) => ({ ...slot, status: index === 1 ? "reserved" : "available" }));
  const { ranges } = changeSelection([pick(1, 0)], pick(1, 2), 240, 3);
  assert.deepEqual(ranges, [pick(1, 0), pick(1, 2)]);
  assert.ok(ranges.every(item => stillAvailable(item, blocked, 240)));
  assert.equal(stillAvailable({ ...pick(1, 0), end_time: "20:00" }, blocked, 240), false);
});
test("合并后超出连续时长限制时保留原清单", () => {
  const original = [pick(1, 0), pick(1, 2)];
  const result = changeSelection(original, pick(1, 1), 120, 3);
  assert.match(result.error, /最多/);
  assert.deepEqual(result.ranges, original);
});
test("half-hour pricing and final total use the backend integer rounding rule", () => {
  assert.equal(rangePrice(13000, { start_time: "18:00", end_time: "18:30" }), 6500);
  assert.equal(rangePrice(13000, { start_time: "18:00", end_time: "20:00" }), 26000);
  assert.equal(rangePrice(10001, { start_time: "18:00", end_time: "18:30" }), 5000);
});
test("expiry is exact and invalid timestamps cannot be paid", () => {
  const now = Date.parse("2026-09-17T18:00:00+08:00");
  assert.equal(remainingSeconds("2026-09-17T18:00:01+08:00", now), 1);
  assert.equal(remainingSeconds("2026-09-17T18:00:00+08:00", now), 0);
  assert.equal(remainingSeconds("bad value", now), 0);
});

test('keep parallel courts and separated slots, merge neighbours and remove just the clicked slot', () => {
  const first = [pick(1, 0), pick(1, 2), pick(2, 0)];
  const merged = changeSelection(first, pick(1, 1), 180, 3).ranges;
  assert.deepEqual(merged, [{ ...pick(1, 0), end_time: '20:00' }, pick(2, 0)]);
  assert.deepEqual(changeSelection(merged, pick(1, 1), 180, 3).ranges, first);
  assert.deepEqual(changeSelection(first, pick(1, 0), 180, 3, true).ranges, first);
  assert.deepEqual(changeSelection(first, pick(2, 0), 180, 3).ranges, first.slice(0, 2));
});

test('a rejected choice keeps the previous list and a stale or missing slot invalidates the range', () => {
  const selected = [pick(1, 0), pick(1, 2)];
  assert.match(changeSelection(selected, pick(2, 0), 120, 2).error, /最多/);
  assert.equal(changeSelection(selected, pick(1, 1), 120, 3).ranges, selected);
  const range = { ...selected[0], end_time: '20:00' };
  assert.equal(stillAvailable(range, slots, 180), true);
  assert.equal(stillAvailable(range, slots, 120), false);
  assert.equal(stillAvailable(range, slots.filter((_, i) => i !== 1), 180), false);
  assert.equal(stillAvailable(range, slots.map((s,i) => i === 1 ? {...s,status:'reserved'} : s), 180), false);
});

test('round each discounted line before adding the total', () => {
  const lines = [pick(1, 0), pick(2, 0)].map(item => quoteRange(item, 10001, 95));
  assert.equal(lines.reduce((sum, item) => sum + item.payable, 0), 19000);
});

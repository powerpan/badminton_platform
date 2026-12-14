import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as vue from 'vue';

const source = readFileSync(new URL('../src/components/PaymentDialog.vue', import.meta.url), 'utf8');
const script = source.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1];
const code = ts.transpileModule(script + '\nexport { query, status, error, loading };', {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function response(status, time = '14:00:00') {
  return { data: { status, business_type: 'reservation', server_now: '2026-12-14T' + time } };
}

async function openDialog(t, initial = 'succeeded') {
  const visible = vue.ref(false), events = [], requests = [];
  const scope = vue.effectScope();
  t.after(() => scope.stop());
  const api = {
    getPayment(id) { requests.push(id); return response(initial); },
    paymentAction() { assert.fail('A query must never submit payment'); },
  };
  const context = {
    exports: {}, Error, defineModel: () => visible, defineProps: () => ({ paymentId: 42 }),
    defineEmits: () => event => events.push(event), setInterval: () => 1,
    require: name => name === 'vue' ? { ...vue, onUnmounted() {} }
      : name === '../api/payment' ? api : { useAuthStore: () => ({}), useRouter: () => ({}) },
  };
  scope.run(() => runInNewContext(code, context));
  visible.value = true;
  await vue.nextTick();
  await new Promise(resolve => setImmediate(resolve));
  return { ...context.exports, visible, api, events, requests };
}

test('checking a paid reservation shows each query time without repeating the paid event', async t => {
  const dialog = await openDialog(t);
  assert.equal(dialog.status.value, '已付款');
  for (const time of ['14:00:12', '14:00:27']) {
    dialog.api.getPayment = id => { dialog.requests.push(id); return response('succeeded', time); };
    await dialog.query();
    assert.match(dialog.status.value, new RegExp('已付款.*' + time));
  }
  assert.deepEqual(dialog.requests, [42, 42, 42]);
  assert.deepEqual(dialog.events, ['paid']);
});

test('a pending payment shows the latest result, clears stale feedback on failure and can retry', async t => {
  const dialog = await openDialog(t, 'pending');
  await dialog.query();
  assert.match(dialog.status.value, /待付款.*14:00:00/);
  dialog.api.getPayment = () => { throw new Error('查询失败'); };
  await dialog.query();
  assert.equal(dialog.error.value, '查询失败');
  assert.equal(dialog.status.value, '待付款');
  assert.equal(dialog.loading.value, false);
  dialog.api.getPayment = () => response('succeeded', '14:01:00');
  await dialog.query();
  assert.equal(dialog.error.value, '');
  assert.match(dialog.status.value, /已付款.*14:01:00/);
  assert.deepEqual(dialog.events, ['paid']);
});

test('a late query error cannot leak into a reopened payment dialog', async t => {
  const dialog = await openDialog(t);
  let reject;
  dialog.api.getPayment = () => new Promise((_, fail) => { reject = fail; });
  const request = dialog.query();
  assert.equal(dialog.loading.value, true);
  dialog.visible.value = false;
  await vue.nextTick();
  dialog.api.getPayment = () => response('pending');
  dialog.visible.value = true;
  await vue.nextTick();
  reject(new Error('上次查询失败'));
  await request;
  assert.equal(dialog.error.value, '');
  assert.equal(dialog.status.value, '待付款');
});

<script setup lang="ts">
defineProps<{
  lines: Array<{ court_id: number; courtLabel: string; start_time: string; end_time: string; amount: string }>;
  dateLabel: string;
  fee: string;
  discountLabel: string;
  discount: string;
  total: string;
  availableBalance: string;
  pendingBalance: string;
  canConfirm: boolean;
  submitting: boolean;
}>();
const remark = defineModel<string>({ default: '' });
const payMethod = defineModel<'balance' | 'mock_alipay'>('payMethod', { default: 'balance' });
defineEmits<{ clear: []; remove: [index: number]; confirm: [] }>();
</script>

<template>
  <form class="booking-receipt" @submit.prevent="$emit('confirm')">
    <div class="booking-receipt__heading">
      <h2>本次预约</h2>
      <button type="button" :disabled="submitting || !lines.length" @click="$emit('clear')">清空</button>
    </div>
    <div class="booking-receipt__session">
      <p>{{ dateLabel }}<span v-if="lines.length"> · 已选 {{ lines.length }} 场</span></p>
      <span v-if="!lines.length" class="booking-receipt__empty">点击空闲时段加入清单，相邻时段会自动合并。</span>
      <ul v-else class="booking-selections">
        <li v-for="(line, index) in lines" :key="line.court_id + line.start_time">
          <div><b>{{ line.courtLabel }}</b><span>{{ line.start_time }}–{{ line.end_time }}</span></div>
          <div><b>{{ line.amount }}</b><button type="button" :aria-label="`移除${line.courtLabel} ${line.start_time}`" :disabled="submitting" @click="$emit('remove', index)">移除</button></div>
        </li>
      </ul>
    </div>
    <dl class="booking-receipt__lines">
      <div><dt>场地费</dt><dd>{{ fee }}</dd></div>
      <div><dt>会员折扣</dt><dd>{{ discountLabel }}</dd></div>
      <div><dt>优惠</dt><dd>−{{ discount }}</dd></div>
    </dl>
    <dl class="booking-receipt__lines booking-receipt__balance">
      <div><dt>可用余额</dt><dd>{{ availableBalance }}</dd></div>
      <div><dt>待支付占用</dt><dd>{{ pendingBalance }}</dd></div>
    </dl>
    <div class="booking-receipt__total"><span>合计</span><strong>{{ total }}</strong></div>
    <fieldset class="booking-payment-method" :disabled="submitting">
      <legend>支付方式</legend>
      <el-radio-group v-model="payMethod" aria-label="预约支付方式"><el-radio value="balance">储值余额</el-radio><el-radio value="mock_alipay">模拟支付宝</el-radio></el-radio-group>
    </fieldset>
    <label class="booking-receipt__remark">
      <span>备注（选填）</span>
      <textarea v-model="remark" maxlength="255" rows="2" :disabled="submitting" aria-label="预约备注" />
    </label>
    <el-button type="primary" native-type="submit" :loading="submitting" :disabled="!canConfirm" class="booking-confirm">{{ lines.length > 1 ? '合并预约 ' + lines.length + ' 场' : '确认预约' }}</el-button>
    <p class="booking-receipt__policy">待付时整组取消，到期自动释放。付款后可在开场前单独取消，按原渠道退款。</p>
  </form>
</template>

<style scoped>
.booking-receipt { color: #202822; font-size: 16px; }
.booking-payment-method { border: 0; padding: 0; margin: 0 0 18px; }
.booking-payment-method legend { font-size: 13px; color: #717973; margin-bottom: 8px; }
.booking-receipt__heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.booking-receipt__heading h2 { font-size: 17px; font-weight: 650; margin: 0; }
.booking-receipt__heading button { border: 0; background: transparent; color: #176447; cursor: pointer; font: inherit; padding: 8px 0 8px 12px; }
.booking-receipt__heading button:disabled { opacity: .45; cursor: default; }
.booking-selections { list-style: none; padding: 0; margin: 0; max-height: 246px; overflow: auto; }
.booking-selections li { display: flex; justify-content: space-between; gap: 10px; padding: 10px 0; font-size: 15px; font-variant-numeric: tabular-nums; }
.booking-selections li + li { border-top: 1px solid #edf0ee; }
.booking-selections div { display: grid; gap: 5px; align-items: center; overflow-wrap: anywhere; }
.booking-selections div:last-child { text-align: right; }
.booking-selections button { background: none; border: 0; padding: 2px 0; color: #176447; justify-self: end; cursor: pointer; }
.booking-receipt__session { padding: 16px 0; display: grid; gap: 10px; }
.booking-receipt__session p { margin: 0; color: #717973; font-size: 18px; }
.booking-receipt__session > span { font-size: 16px; }
.booking-receipt__session .booking-receipt__empty { color: #717973; font-size: 14px; line-height: 1.8; padding-block: 8px; }
.booking-receipt__lines { display: grid; gap: 14px; border-top: 1px solid #e3e7e4; padding: 24px 0; margin: 0; }
.booking-receipt__lines > div { display: flex; justify-content: space-between; gap: 16px; align-items: baseline; }
.booking-receipt__lines dt { color: #717973; }
.booking-receipt__lines dd { margin: 0; font-variant-numeric: tabular-nums; }
.booking-receipt__balance > div:last-child { font-size: 12px; color: #717973; }
.booking-receipt__total { border-top: 1px solid #e3e7e4; padding: 24px 0; display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-weight: 650; }
.booking-receipt__total strong { font-size: 28px; letter-spacing: -.6px; font-variant-numeric: tabular-nums; }
.booking-receipt__remark { display: grid; gap: 8px; font-size: 12px; color: #717973; margin-bottom: 18px; }
.booking-receipt__remark textarea { width: 100%; border: 1px solid #d4dbd6; border-radius: 4px; background: #fff; color: #202822; font: inherit; font-size: 14px; padding: 10px 12px; resize: vertical; min-height: 66px; box-shadow: none; }
.booking-receipt__remark textarea:focus { border-color: #176447; outline: 2px solid #176447; outline-offset: -2px; }
.booking-receipt__remark textarea:disabled { background: #f3f5f3; }
.booking-confirm { width: 100%; height: 46px; border-radius: 4px; --el-color-primary: #176447; --el-color-primary-light-3: #397f62; --el-color-primary-light-5: #8cb09f; --el-color-primary-dark-2: #124e37; font-size: 15px; font-weight: 600; }
.booking-receipt__policy { color: #717973; font-size: 12px; line-height: 1.8; margin: 14px 0 0; }
@media (max-width: 720px) {
  .booking-receipt__session { padding: 18px 0; gap: 8px; }
  .booking-receipt__session p { font-size: 16px; }
  .booking-receipt__lines { padding: 18px 0; gap: 12px; }
  .booking-receipt__total { padding: 18px 0; }
}
</style>

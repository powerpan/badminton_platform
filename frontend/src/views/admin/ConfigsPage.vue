<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

import { adminGetConfigs, adminUpdateConfig, type ConfigItem } from "../../api/admin";
import { confirmAction, setSuccess, setError } from "./shared";

const loading = ref(false);

const configs = ref<ConfigItem[]>([]);

const editingConfig = ref<ConfigItem | null>(null);

const editingWords = computed(() => editingConfig.value?.config_key === 'community_sensitive_words');

const configForm = ref({ config_value: "" });

async function loadConfigs() {
  const response = await adminGetConfigs();
  configs.value = response.data;
}

function editConfig(config: ConfigItem) {
  editingConfig.value = config;
  configForm.value = { config_value: config.config_value };
}

function resetConfigForm() {
  editingConfig.value = null;
  configForm.value = { config_value: "" };
}

async function submitConfig() {
  if (!editingConfig.value) return;
  const nextValue = configForm.value.config_value.trim();
  if (!nextValue) {
    setError(new Error("配置值不能为空"), "更新规则配置失败");
    return;
  }
  const prompt = editingWords.value ? '保存后，新发布的动态将按这份词表审核。确认保存？'
    : `确认保存规则 ${editingConfig.value.config_key} = ${nextValue}？`;
  if (!(await confirmAction(prompt))) return;
  loading.value = true;
  try {
    await adminUpdateConfig(editingConfig.value.config_key, nextValue);
    resetConfigForm();
    await loadConfigs();
    setSuccess("规则配置已更新");
  } catch (error) {
    setError(error, "更新规则配置失败");
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  loading.value = true;
  try {
    await loadConfigs();
  } catch (error) { setError(error, "数据加载失败"); }
  finally { loading.value = false; }
});
</script>

<template>
  <section class="page-header"><h1>规则配置</h1><p>设置营业时间、预约限制和球友圈敏感词。</p></section>
  <el-card shadow="never" class="admin-shell element-admin">
    <section v-loading="loading" class="admin-section">
      <el-table :data="configs" empty-text="暂无规则配置" stripe>
        <el-table-column prop="config_key" label="配置键" min-width="220" />
        <el-table-column prop="config_value" label="配置值" min-width="160" show-overflow-tooltip />
        <el-table-column prop="description" label="说明" min-width="260" />
        <el-table-column label="操作" fixed="right" width="100"><template #default="{ row }"><el-button link type="primary" @click="editConfig(row)">编辑</el-button></template></el-table-column>
      </el-table>
    </section>
    <el-drawer :model-value="Boolean(editingConfig)" :title="editingWords ? '球友圈敏感词' : `编辑规则：${editingConfig?.config_key || ''}`" size="min(600px, 100vw)" @close="resetConfigForm" class="admin-edit-drawer">
      <el-alert :title="editingConfig?.description || '修改后会影响后续业务判断。'" type="info" show-icon :closable="false" />
      <el-form label-position="top" class="element-form" @submit.prevent="submitConfig">
        <el-form-item v-if="editingWords" label="敏感词">
          <el-input v-model="configForm.config_value" type="textarea" :rows="7" maxlength="255" show-word-limit />
          <small>空格也会分词。匹配时忽略大小写、全角半角和标点。</small>
        </el-form-item>
        <el-form-item v-else label="配置值"><el-input v-model="configForm.config_value" /></el-form-item>
        <div class="dialog-actions">
          <el-button @click="resetConfigForm">取消</el-button>
          <el-button type="primary" :loading="loading" native-type="submit">保存规则</el-button>
        </div>
      </el-form>
    </el-drawer>
  </el-card>
</template>

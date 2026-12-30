<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ value: string }>();
const MAP: Record<string, string> = {
  '正常': 'success', '进行中': 'primary', '已通过': 'success', approved: 'success', active: 'success',
  '进度偏慢': 'warning', '待开始': 'info', '临期': 'warning', pending: 'warning', '待批阅': 'warning',
  '需关注': 'danger', '已驳回': 'danger', rejected: 'danger', '已撤回': 'danger', '红线': 'danger',
  '未开始': 'info', '已结束': 'info', '已截止': 'info', disabled: 'info',
};
const type = computed(() => MAP[props.value] || 'info');
const LABEL: Record<string, string> = { pending: '待审批', approved: '已通过', rejected: '已驳回', active: '启用', disabled: '停用' };
const text = computed(() => LABEL[props.value] || props.value);
</script>
<template><el-tag :type="type as any" size="small" effect="light">{{ text }}</el-tag></template>

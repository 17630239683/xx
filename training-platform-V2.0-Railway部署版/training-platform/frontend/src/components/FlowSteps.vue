<script setup lang="ts">
defineProps<{ query?: string; action?: string; result?: string }>();
</script>
<template>
  <div class="flow">
    <div class="s"><b>1 查询</b>{{ query || '校验角色、页面与对象，读取数据范围' }}</div>
    <div class="s"><b>2 操作</b>{{ action || '确认前置条件，调用服务端 API 写入数据库' }}</div>
    <div class="s"><b>3 结果</b>{{ result || '刷新列表、反馈提示、写入审计留痕' }}</div>
  </div>
</template>

<script setup lang="ts">
import type { Question, Filters } from '../domain/questions'
import { levels, types } from '../domain/questions'
import { moduleNames } from '../content/bank'
import { computed } from 'vue'

const props = defineProps<{ pool: Question[]; hideModule?: boolean; requireModule?: boolean }>()
const filters = defineModel<Filters>({ required: true })
const modules = computed(() => [...new Set(props.pool.map(q => q.moduleId))])
</script>

<template>
  <div class="filters">
    <select v-if="!hideModule" v-model="filters.moduleId" aria-label="模块" class="full">
      <option v-if="!requireModule" value="">全部模块</option>
      <option v-for="m in modules" :key="m" :value="m">{{ moduleNames[m] || m }}</option>
    </select>
    <select v-model="filters.type" aria-label="题型">
      <option value="">全部题型</option>
      <option v-for="(title,key) in types" :key="key" :value="key">{{ title }}</option>
    </select>
    <select v-model="filters.difficulty" aria-label="难度">
      <option :value="0">全部难度</option>
      <option v-for="(level,i) in levels" :key="i" :value="i+1">{{ i+1 }} · {{ level }}</option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { levels, types, type Question } from '../domain/questions'
import { moduleNames } from '../content/bank'
defineProps<{ question: Question }>()
</script>

<template>
  <div class="q-meta">
    <span class="q-type">{{ types[question.type] }}</span>
    <span :class="'level-' + question.difficulty">{{ levels[question.difficulty-1] }}</span>
    <span>{{ moduleNames[question.moduleId] ?? question.moduleId }}</span>
  </div>
</template>

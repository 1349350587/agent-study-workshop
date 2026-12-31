<script setup lang="ts">
import { ArrowLeft, ChevronRight, ClipboardCheck } from '@lucide/vue'
import { usePractice } from '../domain/practice'
import { elapsed } from '../domain/exam'
const practice = usePractice()
</script>
<template>
  <header class="reader-head">
    <div class="bar">
      <RouterLink to="/bank" class="icon-link" aria-label="返回题库" replace><ArrowLeft /></RouterLink>
      <strong>考试记录</strong>
    </div>
  </header>
  <main class="scroll">
    <div class="wrap practice records">
      <div v-if="!practice.history.length" class="center">
        <ClipboardCheck :size="42" /><p>完成测验或练习后，可在这里回顾成绩和解析。</p>
        <RouterLink class="primary" to="/bank" replace>去题库</RouterLink>
      </div>
      <div v-else class="card resume-list">
        <RouterLink v-for="a in practice.history" :key="a.id" :to="'/exam/' + a.id">
          <div>
            <strong>{{ a.paper.title }}</strong>
            <small>{{ new Date(a.submittedAt!).toLocaleString() }}</small>
            <small>{{ a.answers.length }} 题 · 用时 {{ elapsed(a) }}</small>
          </div>
          <b>{{ a.result!.score }} 分</b><ChevronRight :size="18" />
        </RouterLink>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, History, RotateCcw, BookOpenCheck } from '@lucide/vue'
import { usePractice } from '../domain/practice'
import { type Mistake, mistakeId } from '../domain/exam'
import { emptyFilters, matches } from '../domain/questions'
import { knowledgeNames } from '../content/bank'
import Filters from './Filters.vue'
import QuestionMeta from './QuestionMeta.vue'

const practice = usePractice()
const router = useRouter()
const filters = ref(emptyFilters())
const dueOnly = ref(practice.due.length > 0)
const reasons = ['概念不清', '审题疏漏', '知识遗忘', '推理错误', '漏选或多选', '未作答']
const reason = ref('')
const pool = computed(() => practice.mistakes.map(m => m.question))
const list = computed(() => (dueOnly.value ? practice.due : practice.mistakes).filter(m =>
  matches(m.question, filters.value) && (!reason.value || m.reason === reason.value)))
const due = computed(() => list.value.filter(m => Date.parse(m.dueAt) <= practice.now))
const draft = computed(() => practice.drafts.find(a => a.paper.mode === 'review'))
function wrongText(m: Mistake) {
  return m.question.options.length
    ? m.question.options.filter(o => m.original.choices.includes(o.id)).map(o => o.text).join('、')
    : m.original.text
}
async function start(items: Mistake[]) {
  if (!items.length) return
  const existing = practice.drafts.find(a => a.paper.mode === 'review' &&
    a.paper.questions.some(q => items.some(m => m.id === mistakeId(q))))
  const id = existing?.id ?? await practice.begin('review', '错题复习', items.map(m => m.question))
  if (id) await router.push('/exam/' + id)
}
</script>

<template>
  <main class="scroll">
    <div class="wrap practice">
      <header class="brand"><h1>错题本</h1><RouterLink to="/records" class="text-action"><History :size="18" />考试记录</RouterLink></header>
      <div v-if="!practice.mistakes.length" class="center card">
        <BookOpenCheck :size="42" /><h2>暂无错题</h2><p>做完测验后，未得满分的题会自动收录。</p>
        <RouterLink to="/bank" class="primary">去题库</RouterLink>
      </div>
      <template v-else>
        <section class="card setup">
          <div class="switcher">
            <button :aria-pressed="dueOnly" @click="dueOnly=true">到期 {{ practice.due.length }}</button>
            <button :aria-pressed="!dueOnly" @click="dueOnly=false">全部 {{ practice.mistakes.length }}</button>
          </div>
          <Filters v-model="filters" :pool="pool" />
          <select v-model="reason" aria-label="按错因筛选">
            <option value="">全部错因</option>
            <option v-for="r in reasons" :key="r">{{ r }}</option>
          </select>
          <RouterLink v-if="draft" class="primary full" :to="'/exam/' + draft.id">继续上次复习 <ArrowRight :size="18" /></RouterLink>
          <button v-else class="primary full" :disabled="!due.length || practice.busy" @click="start(due)">
            {{ due.length ? '复习到期题 · ' + due.length + ' 题' : '暂无到期题目' }}
          </button>
        </section>
        <div class="list-title">
          <h2>待巩固 <small>{{ list.length }} 题</small></h2>
          <button class="text-action" @click="filters=emptyFilters(); reason=''; dueOnly=false"><RotateCcw :size="16" />重置筛选</button>
        </div>
        <p v-if="!list.length" class="center card">此筛选下没有错题。</p>
        <article v-for="m in list" :key="m.id" class="card mistake">
          <QuestionMeta :question="m.question" />
          <h3>{{ m.question.stem.split('\n')[0] }}</h3>
          <p class="caption">{{ m.question.knowledgeIds.map(k => knowledgeNames[k] ?? k).join(' · ') }} · 已复习 {{ m.reviews }} 次</p>
          <p class="caption">{{ Date.parse(m.dueAt) <= practice.now ? '已到期' : '下次复习　' + new Date(m.dueAt).toLocaleString() }}</p>
          <details><summary>查看原作答</summary><p>{{ wrongText(m) || '未作答' }}</p></details>
          <div class="actions">
            <select :value="m.reason" :disabled="practice.busy" aria-label="标记错因"
              @change="practice.markReason(m.id, ($event.target as HTMLSelectElement).value)">
              <option value="">标记错因</option><option v-for="r in reasons" :key="r">{{ r }}</option>
            </select>
            <button class="outline" :disabled="practice.busy" @click="start([m])">重做</button>
          </div>
        </article>
      </template>
    </div>
  </main>
</template>

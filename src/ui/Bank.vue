<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ChevronRight, History, ListChecks, RotateCcw, NotebookPen, Timer } from '@lucide/vue'
import { course } from '../content'
import { bank, moduleNames } from '../content/bank'
import { usePractice } from '../domain/practice'
import { draw, emptyFilters, matches, type Question } from '../domain/questions'
import { answered, modes, targets, type Mode } from '../domain/exam'
import Filters from './Filters.vue'
import QuestionMeta from './QuestionMeta.vue'

const practice = usePractice()
const route = useRoute()
const router = useRouter()
const filter = ref(emptyFilters())
const lessonId = ref(course.lessons.find(l => l.id === route.query.lesson)?.id ?? course.lessons[0]?.id)
const mode = ref<keyof typeof targets>(route.query.lesson ? 'chapter' : 'mixed')
const pool = computed(() => bank.questions.filter(q =>
  (mode.value !== 'chapter' || q.lessonId === lessonId.value) && matches(q, filter.value)))
const count = computed(() => Math.min(pool.value.length, targets[mode.value]))
const title = computed(() => mode.value === 'chapter'
  ? course.lessons.find(l => l.id === lessonId.value)?.title
  : moduleNames[filter.value.moduleId])
function change(next: keyof typeof targets) {
  mode.value = next
  filter.value = emptyFilters()
  if (next === 'module') filter.value.moduleId = bank.questions[0].moduleId
}
async function begin(kind: Mode, name: string, questions: Question[]) {
  if (!questions.length) return
  const id = await practice.begin(kind, name, questions)
  if (id) await router.push('/exam/' + id)
}
function launch() {
  const label = title.value ? title.value + ' · ' + modes[mode.value] : modes[mode.value]
  return begin(mode.value, label, draw(pool.value, targets[mode.value]))
}
</script>

<template>
  <main class="scroll">
    <div class="wrap practice">
      <header class="brand">
        <h1>题库</h1>
        <RouterLink to="/records" class="text-action"><History :size="18" />考试记录</RouterLink>
      </header>
      <div v-if="practice.drafts.length" class="card resume-list">
        <RouterLink v-for="draft in practice.drafts" :key="draft.id" :to="'/exam/' + draft.id">
          <Timer :size="22" /><div><strong>{{ draft.paper.title }}</strong>
            <small>已答 {{ draft.answers.filter(answered).length }} / {{ draft.answers.length }} 题</small>
          </div>
          <b>{{ draft.phase === 'grading' ? '继续自评' : '继续作答' }}</b><ChevronRight :size="16" />
        </RouterLink>
      </div>
      <section class="card setup">
        <h2><NotebookPen />组卷考试</h2>
        <div class="switcher" aria-label="考试方式">
          <button v-for="(_,kind) in targets" :key="kind" :aria-pressed="mode === kind"
            @click="change(kind)">{{ modes[kind] }}</button>
        </div>
        <select v-if="mode === 'chapter'" v-model="lessonId" aria-label="章节">
          <option v-for="l in course.lessons" :key="l.id" :value="l.id">{{ l.title }}</option>
        </select>
        <Filters v-model="filter" :pool="bank.questions" :hide-module="mode !== 'module'" require-module />
        <p v-if="pool.length < targets[mode]" class="notice" role="status">
          目标 {{ targets[mode] }} 题，当前仅有 {{ pool.length }} 题。{{ count ? '将按实际数量组卷，不重复抽题。' : '请放宽筛选条件。' }}
        </p>
        <button class="primary full" :disabled="!count || practice.busy" @click="launch">
          开始{{ mode === 'chapter' ? '测验' : '考试' }} · {{ count }} 题 <ArrowRight :size="18" />
        </button>
      </section>
      <div class="list-title">
        <h2><ListChecks />单题练习 <small>{{ pool.length }} 题</small></h2>
        <button class="text-action" @click="change(mode)"><RotateCcw :size="15" />重置筛选</button>
      </div>
      <p class="caption">本版题目与难度待人工审核，成绩仅供练习参考。</p>
      <div v-if="pool.length" class="card question-list">
        <button v-for="q in pool" :key="q.id" :disabled="practice.busy"
          @click="begin('practice', moduleNames[q.moduleId] + ' · 单题练习', [q])">
          <div><QuestionMeta :question="q" /><p>{{ q.stem.split('\n')[0] }}</p></div><ChevronRight :size="18" />
        </button>
      </div>
      <div v-else class="center card"><p>没有符合条件的题目</p></div>
    </div>
  </main>
</template>

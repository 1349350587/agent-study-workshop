<script setup lang="ts">
import { computed } from 'vue'
import { Circle, CircleCheck, Square, SquareCheck } from '@lucide/vue'
import type { Answer } from '../domain/exam'
import type { Question } from '../domain/questions'
import { knowledgeNames } from '../content/bank'
import Markdown from './Markdown.vue'
import QuestionMeta from './QuestionMeta.vue'

const props = defineProps<{
  question: Question
  answer: Answer
  phase: 'working' | 'grading' | 'done'
  fraction?: number
  disabled: boolean
}>()
const emit = defineEmits<{ change: [patch: Partial<Answer>] }>()
const multi = computed(() => props.question.type === 'multiple')
const active = computed(() => props.phase === 'working')
function choose(id: string) {
  const choices = props.answer.choices
  emit('change', { choices: !multi.value ? [id] : choices.includes(id)
    ? choices.filter(c => c !== id) : [...choices, id] })
}
function check(index: number) {
  const checks = props.answer.checks
  emit('change', { checks: checks.includes(index) ? checks.filter(i => i !== index) : [...checks, index] })
}
const letter = (i: number) => String.fromCharCode(65 + i)
const letters = (ids: string[]) => props.question.options.flatMap((o,i) => ids.includes(o.id) ? [letter(i)] : []).join('、')
</script>
<template>
  <section class="question-body">
    <QuestionMeta :question="question" />
    <div class="question-stem"><Markdown :text="question.stem" /></div>
    <div v-if="question.options.length" class="options" role="group" aria-label="备选答案">
      <button v-for="(option,i) in question.options" :key="option.id"
        :aria-pressed="answer.choices.includes(option.id)" :disabled="disabled || !active"
        :class="{ correct: !active && question.answer.includes(option.id),
                  wrong: !active && answer.choices.includes(option.id) && !question.answer.includes(option.id) }"
        @click="choose(option.id)">
        <b>{{ letter(i) }}.</b><span>{{ option.text }}</span>
        <component :is="answer.choices.includes(option.id) ? (multi ? SquareCheck : CircleCheck) : (multi ? Square : Circle)" :size="21" />
      </button>
    </div>
    <template v-else-if="active">
      <textarea :value="answer.text" :disabled="disabled" aria-label="你的答案" :rows="question.type === 'blank' ? 2 : 6"
        :placeholder="question.type === 'blank' ? '填写答案' : '先独立作答，交卷后对照要点自评'"
        @input="emit('change', { text: ($event.target as HTMLTextAreaElement).value })" />
    </template>
    <template v-if="!active">
      <div class="written">
        <h3>你的答案</h3>
        <p>{{ (question.options.length ? letters(answer.choices) : answer.text.trim() ? answer.text : '') || '未作答' }}</p>
      </div>
      <div v-if="phase === 'grading'" class="self-grade">
        <h3>勾选你答到的要点</h3>
        <p class="caption">每个要点等分，未勾选计零分。已选 {{ answer.checks.length }} / {{ question.answer.length }} 项。</p>
        <button v-for="(point,i) in question.answer" :key="point" :disabled="disabled"
          :aria-pressed="answer.checks.includes(i)" @click="check(i)">
          <component :is="answer.checks.includes(i) ? SquareCheck : Square" :size="20" />{{ point }}
        </button>
      </div>
      <div v-else class="solution">
        <h3>{{ fraction === 1 ? '回答正确' : fraction ? '部分得分' : '未得分' }}</h3>
        <p v-if="question.options.length || question.type === 'blank'">
          参考答案　{{ question.options.length ? letters(question.answer) : question.answer.join(' 或 ') }}
        </p>
        <template v-else>
          <p>自评要点　{{ answer.checks.length }} / {{ question.answer.length }}</p>
          <p v-for="(point,i) in question.answer" :key="point">{{ answer.checks.includes(i) ? '✓ 已答' : '○ 未答' }}　{{ point }}</p>
        </template>
        <h3>解析</h3>
        <p>{{ question.explanation }}</p>
        <p class="caption">{{ question.knowledgeIds.map(k => knowledgeNames[k] ?? k).join(' · ') }}</p>
        <p class="caption">{{ question.id }} v{{ question.version }} · {{ question.source }}</p>
      </div>
    </template>
  </section>
</template>

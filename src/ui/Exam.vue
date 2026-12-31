<script setup lang="ts">
import { computed, ref, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Timer, X } from '@lucide/vue'
import { usePractice } from '../domain/practice'
import { answered, elapsed, modes, pending, type Answer } from '../domain/exam'
import QuestionBody from './QuestionBody.vue'

const route = useRoute()
const router = useRouter()
const practice = usePractice()
const attempt = computed(() => practice.data.attempts[String(route.params.id)])
const done = computed(() => attempt.value.phase === 'done')
const grading = computed(() => attempt.value.phase === 'grading')
const selected = ref(0)
const index = computed(() => done.value ? selected.value : attempt.value.cursor)
const question = computed(() => attempt.value.paper.questions[index.value])
const answer = computed(() => attempt.value.answers[index.value])
const marked = computed(() => attempt.value.answers.filter(a => a.marked).length)
const count = computed(() => attempt.value.answers.filter(answered).length)
const total = computed(() => attempt.value.answers.length)
const dialog = ref<HTMLDialogElement>()
const confirming = ref(false)
const scroller = ref<HTMLElement>()
const time = ref(Date.now())
const timer = setInterval(() => time.value = Date.now(), 1000)
onUnmounted(() => clearInterval(timer))
watch(() => [attempt.value?.phase, attempt.value?.cursor, selected.value], async () => {
  await nextTick()
  scroller.value?.scrollTo(0, 0)
})
function update(patch: Partial<Answer>) {
  const a = attempt.value
  practice.edit(a, () => Object.assign(a.answers[a.cursor], patch))
}
function jump(i: number) {
  dialog.value?.close()
  if (done.value) selected.value = i
  else practice.edit(attempt.value, () => attempt.value.cursor = i)
}
function sheet(confirm = false) {
  confirming.value = confirm
  dialog.value?.showModal()
}
async function submit() {
  dialog.value?.close()
  await practice.handIn(attempt.value.id, grading.value ? answer.value.checks : undefined)
}
function leave() {
  const a = attempt.value
  router.replace(a.paper.mode === 'review' ? '/mistakes' : a.phase === 'done' ? '/records' : '/bank')
}
</script>

<template>
  <div v-if="!attempt" class="center"><p>找不到这份试卷</p><RouterLink class="primary" to="/bank" replace>返回题库</RouterLink></div>
  <template v-else>
    <header class="reader-head">
      <div class="bar exam-bar">
        <button aria-label="返回" @click="leave"><ArrowLeft /></button>
        <strong>{{ done ? '成绩与解析' : grading ? '主观题自评' : modes[attempt.paper.mode] }}</strong>
        <span class="clock"><Timer :size="16" />{{ elapsed(attempt, time) }}</span>
        <button v-if="!grading" aria-label="答题卡" @click="sheet()"><LayoutGrid :size="22" /></button>
      </div>
    </header>
    <main ref="scroller" class="scroll paper">
      <div class="exam-wrap">
        <section v-if="done && attempt.result" class="result">
          <div><b>{{ attempt.result.score }}</b> / {{ attempt.paper.rules.points }} 分</div>
          <span>{{ attempt.paper.title }}</span>
          <p>答对 {{ attempt.result.fractions.filter(v => v === 1).length }} / {{ total }} 题 · 用时 {{ elapsed(attempt) }}</p>
        </section>
        <div v-else-if="grading" class="tag">已交卷 · 还有 {{ pending(attempt).length }} 题待自评</div>
        <div class="position">
          <progress aria-label="题目位置" :max="total" :value="index+1" />
          <b>{{ index + 1 }} / {{ total }}</b>
          <button v-if="attempt.phase === 'working'" :aria-pressed="answer.marked" :disabled="practice.busy"
            @click="update({ marked: !answer.marked })"><Flag :size="17" />{{ answer.marked ? '已标记' : '标记' }}</button>
        </div>
        <QuestionBody :key="index" :question="question" :answer="answer" :phase="attempt.phase"
          :fraction="attempt.result?.fractions[index]" :disabled="practice.busy" @change="update" />
        <p v-if="!grading" class="caption rules">
          每题等权。多选{{ attempt.paper.rules.multiple }}，填空{{ attempt.paper.rules.blank }}。主观题{{ attempt.paper.rules.subjective }}。
        </p>
        <p v-if="done" class="caption">题库 v{{ attempt.paper.bankVersion }} · 判分规则 v{{ attempt.paper.rules.version }}</p>
      </div>
    </main>
    <footer class="reader-foot">
      <div class="bar">
        <button v-if="grading" class="primary" :disabled="practice.busy" @click="submit">
          {{ pending(attempt).length === 1 ? '确认自评并查看成绩' : '确认自评，下一题' }}
        </button>
        <template v-else>
          <button v-if="index > 0" class="outline" :disabled="practice.busy" @click="jump(index-1)">上一题</button>
          <button v-if="!done && index+1 < total" class="text-action" :disabled="practice.busy" @click="sheet(true)">交卷</button>
          <button v-if="index+1 < total" class="primary" :disabled="practice.busy" @click="jump(index+1)">
            下一题 <ArrowRight :size="18" />
          </button>
          <button v-else-if="done" class="primary" @click="leave">{{ attempt.paper.mode === 'review' ? '返回错题' : '查看记录' }}</button>
          <button v-else class="primary" :disabled="practice.busy" @click="sheet(true)">交卷</button>
        </template>
      </div>
    </footer>
    <dialog ref="dialog" class="sheet" aria-label="答题卡与交卷" @click.self="dialog?.close()">
      <div>
        <div class="bar"><h2>{{ confirming ? '确认交卷？' : '答题卡' }}</h2><button aria-label="关闭" @click="dialog?.close()"><X /></button></div>
        <p v-if="done">点选题号查看解析，✓ 表示满分。</p>
        <p v-else>已答 {{ count }} 题 · 未答 {{ total-count }} 题 · 标记 {{ marked }} 题</p>
        <template v-if="confirming">
          <p>交卷后不能修改原答案。未答题计零分，已作答的主观题将进入自评。</p>
          <div class="bar"><button class="outline" @click="dialog?.close()">继续答题</button>
            <button class="primary" :disabled="practice.busy" @click="submit">确认交卷</button></div>
        </template>
        <template v-else>
          <div class="grid">
            <button v-for="(item,i) in attempt.answers" :key="i" :aria-current="index === i ? 'step' : undefined"
              :class="{ filled: answered(item), missed: done && attempt.result!.fractions[i] < 1 }" @click="jump(i)">
              {{ i+1 }}{{ done && attempt.result!.fractions[i] === 1 ? '✓' : '' }}
              <Flag v-if="item.marked" :size="12" aria-label="已标记" />
            </button>
          </div>
          <button v-if="!done" class="primary full" @click="confirming=true">交卷</button>
        </template>
      </div>
    </dialog>
  </template>
</template>

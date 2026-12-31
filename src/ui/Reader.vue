<script setup lang="ts">
import { computed, onMounted, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, List, X, Check, Eye } from '@lucide/vue'
import { course } from '../content'
import { useStudy } from '../domain/study'
import Markdown from './Markdown.vue'

const router = useRouter()
const route = useRoute()
const study = useStudy()
const lesson = course.lessons.find(l => l.id === route.params.id)
const previous = lesson && study.records[lesson.id]
const index = ref(previous?.completed ? 0 : previous?.section ?? 0)
const section = computed(() => lesson?.sections[index.value])
const last = computed(() => index.value + 1 === lesson?.sections.length)
const revealed = ref(false)
const contents = ref<HTMLDialogElement>()
const scroll = ref<HTMLElement>()
const heading = ref<HTMLElement>()
const retry = ref<() => void>()
const home = () => router.replace('/')

async function go(to: number, finish = false) {
  if (!lesson || study.saving) return
  contents.value?.close()
  if (!await study.record(lesson, to, finish)) {
    retry.value = () => go(to, finish)
    return
  }
  if (finish) return home()
  if (to !== index.value) {
    revealed.value = false
    index.value = to
    await nextTick()
    heading.value?.focus({ preventScroll: true })
    scroll.value?.scrollTo(0, 0)
  }
}
onMounted(() => go(index.value))
</script>

<template>
  <template v-if="lesson && section">
    <header class="reader-head">
      <div class="bar">
        <button aria-label="返回学习" @click="home"><ArrowLeft /></button>
        <strong>{{ lesson.title }}</strong>
        <button @click="contents?.showModal()"><List :size="19" />目录</button>
      </div>
      <progress :value="index + 1" :max="lesson.sections.length" aria-label="章节位置" />
    </header>
    <main ref="scroll" class="scroll paper">
      <article class="reading">
        <span class="tag">第 {{ index + 1 }} / {{ lesson.sections.length }} 节</span>
        <h1 ref="heading" tabindex="-1">{{ index === 0 ? lesson.subtitle : section.title }}</h1>
        <h2 v-if="!index">{{ section.title }}</h2>
        <Markdown :key="index" :text="section.body" />
        <template v-if="section.solution">
          <button v-if="!revealed" class="outline" @click="revealed = true"><Eye :size="18" />查看解析</button>
          <div v-else class="solution" aria-live="polite"><Markdown :text="section.solution" /></div>
        </template>
        <RouterLink v-if="last" :to="{ path: '/bank', query: { lesson: lesson.id } }" class="primary full lesson-quiz">
          开始本章测验 <ArrowRight :size="18" />
        </RouterLink>
      </article>
    </main>
    <footer class="reader-foot">
      <div v-if="study.saveError" role="alert">进度未保存 <button @click="retry?.()">重试</button></div>
      <div class="bar">
        <button v-if="index" class="outline" :disabled="study.saving" @click="go(index - 1)">上一节</button>
        <button class="primary" :disabled="study.saving" @click="last ? go(index, true) : go(index + 1)">
          {{ last ? '完成本章' : '下一节' }} <component :is="last ? Check : ArrowRight" :size="20" />
        </button>
      </div>
    </footer>
    <dialog ref="contents" aria-label="章节目录" @click.self="contents?.close()">
      <div>
        <div class="bar"><h2>章节目录</h2><button aria-label="关闭目录" @click="contents?.close()"><X /></button></div>
        <button v-for="(part, i) in lesson.sections" :key="part.title" :aria-current="i === index ? 'step' : undefined"
                class="jump" @click="go(i)">{{ i + 1 }}　{{ part.title }}</button>
      </div>
    </dialog>
  </template>
  <div v-else class="center">
    <p>未找到这个章节，请返回学习路线。</p><button class="primary" @click="home">返回学习</button>
  </div>
</template>

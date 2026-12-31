<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowRight, CalendarCheck, Check, ChevronDown, ChevronRight, Clock3,
  GraduationCap, History, Route, BookOpenCheck, CircleCheck,
} from '@lucide/vue'
import { course } from '../content'
import { useStudy } from '../domain/study'

import { usePractice } from '../domain/practice'
const practice = usePractice()
const study = useStudy()
const appName = import.meta.env.VITE_APP_TITLE || 'Agent 学习工坊'
const opened = ref<string>()
const percent = computed(() => Math.round(study.completed / (course.lessons.length || 1) * 100))
const lesson = computed(() => study.current)
const progress = computed(() => lesson.value && study.records[lesson.value.id])
function state(mod: typeof course.modules[number]) {
  if (!mod.lessons.length) return '待开放'
  if (mod.lessons.every(l => study.records[l.id]?.completed)) return '已完成'
  return mod.lessons.some(l => study.records[l.id]) ? '学习中' : '未学习'
}
</script>

<template>
  <main class="scroll">
    <div class="home wrap">
      <header class="brand">
        <h1><img src="/mark.svg" alt="" width="34" height="34">{{ appName }}</h1>
        <RouterLink to="/profile" class="round" aria-label="查看学习统计"><GraduationCap /></RouterLink>
      </header>
      <div class="dashboard">
        <div class="summary">
          <section class="hero" aria-label="学习进度">
            <img src="/book.svg" alt="" />
            <span>学习进度</span>
            <div class="score"><strong>{{ percent }}<small>%</small></strong></div>
            <progress :value="percent" max="100" aria-label="已完成章节比例" />
            <div class="metrics"><span>已完成 {{ study.completed }} / {{ course.lessons.length }} 章</span><span>掌握度 · {{ practice.mastery }}</span></div>
          </section>
          <section v-if="lesson" class="card today">
            <h2><CalendarCheck />今日学习</h2>
            <div class="focus">
              <img src="/python.svg" alt="" width="70" height="70" />
              <div>
                <h3>{{ lesson.title }}</h3>
                <p>{{ lesson.subtitle }}</p>
              </div>
            </div>
            <div class="actions">
              <span><Clock3 :size="16" />{{ progress && !progress.completed ? '第 ' + (progress.section + 1) + ' / ' + lesson.sections.length + ' 节' : '约 ' + lesson.minutes + ' 分钟' }}</span>
              <RouterLink class="primary" :to="'/lesson/' + lesson.id">
                {{ progress?.completed ? '回顾章节' : progress ? '继续学习' : '开始学习' }}<ArrowRight :size="19" />
              </RouterLink>
            </div>
          </section>
          <p v-else class="card today">暂无可学习的章节</p>
          <RouterLink class="card review" to="/mistakes">
            <History /><strong>今日复习</strong><span>{{ practice.due.length ? practice.due.length + ' 题到期' : '暂无到期题目' }}</span><ChevronRight :size="18" />
          </RouterLink>
        </div>
        <section class="road">
          <h2><Route />学习路线 <small>{{ course.modules.length }} 个模块</small></h2>
          <ol class="card timeline">
            <li v-for="mod in course.modules" :key="mod.id"
                :class="{ active: mod.id === lesson?.moduleId, done: state(mod) === '已完成' }">
              <span class="node" aria-hidden="true"><Check v-if="state(mod) === '已完成'" :size="14" /></span>
              <button class="module" :aria-expanded="opened === mod.id" :aria-controls="mod.id"
                @click="opened = opened === mod.id ? undefined : mod.id">
                <b>{{ mod.title }}</b>
                <span>{{ state(mod) }}</span>
                <ChevronDown :size="18" />
              </button>
              <div :id="mod.id" v-show="opened === mod.id" class="details">
                <p v-if="!mod.lessons.length">计划内容包括{{ mod.topics }}。</p>
                <RouterLink v-for="item in mod.lessons" :key="item.id" :to="'/lesson/' + item.id">
                  <component :is="study.records[item.id]?.completed ? CircleCheck : BookOpenCheck" :size="18" />
                  {{ item.subtitle }} <ChevronRight :size="16" />
                </RouterLink>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </div>
  </main>
</template>

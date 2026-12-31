<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { tabs } from './navigation'
import { useStudy } from '../domain/study'
import { course } from '../content'
import { usePractice } from '../domain/practice'

const route = useRoute()
const page = computed(() => tabs.find(t => t.path === route.path)!)
const practice = usePractice()
const study = useStudy()
</script>

<template>
  <main class="scroll">
    <div class="wrap secondary">
      <h1>{{ page.title }}</h1>
      <div v-if="page.path === '/profile'" class="card today">
        <h2>学习统计</h2>
        <p>已完成 {{ study.completed }} / {{ course.lessons.length }} 章</p>
        <p>已读章节 {{ Object.keys(study.records).length }}</p>
        <p>掌握度（最近一次考试）　{{ practice.mastery }}</p>
        <p>已完成考试及练习 {{ practice.history.length }} 次 · 错题 {{ practice.mistakes.length }} 道</p>
        <RouterLink to="/records" class="text-action">查看考试记录</RouterLink>
      </div>
      <div v-else class="center">
        <component :is="page.icon" :size="42" />
        <p>{{ page.description }}</p>
        <RouterLink to="/" class="primary" replace>返回学习</RouterLink>
      </div>
    </div>
  </main>
</template>

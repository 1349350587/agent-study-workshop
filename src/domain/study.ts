import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { course } from '../content'
import type { Lesson } from './course'
import { usePractice } from './practice'
import { openDatabase, progressRepository, type Progress, type Repository } from '../storage/progress'

export const useStudy = defineStore('study', () => {
  const practice = usePractice()
  const records = ref<Record<string, Progress>>({})
  const status = ref<'loading' | 'ready' | 'failed'>('loading')
  const saving = ref(false)
  const saveError = ref(false)
  let repo: Repository

  const completed = computed(() => course.lessons.filter(l => records.value[l.id]?.completed).length)
  const current = computed(() => {
    const recent = Object.values(records.value).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))
    const id = recent.find(p => !p.completed)?.lessonId
    return course.lessons.find(l => l.id === id)
      ?? course.lessons.find(l => !records.value[l.id]?.completed)
      ?? course.lessons.find(l => l.id === recent[0]?.lessonId)
  })

  async function init() {
    status.value = 'loading'
    try {
      const db = await openDatabase(course)
      repo = progressRepository(db)
      await practice.init(db)
      const data: Record<string, Progress> = {}
      for (const p of await repo.load()) {
        const lesson = course.lessons.find(l => l.id === p.lessonId)
        if (lesson) data[p.lessonId] = { ...p, section: Math.min(p.section, lesson.sections.length - 1) }
      }
      records.value = data
      status.value = 'ready'
    } catch {
      status.value = 'failed'
    }
  }

  async function record(lesson: Lesson, section: number, finish = false) {
    if (saving.value || !lesson.sections[section]) return false
    saving.value = true
    saveError.value = false
    const p = {
      lessonId: lesson.id, section, updatedAt: new Date().toISOString(),
      completed: finish || Boolean(records.value[lesson.id]?.completed),
    }
    try {
      await repo.save(p)
      records.value[lesson.id] = p
      return true
    } catch {
      saveError.value = true
      return false
    } finally {
      saving.value = false
    }
  }
  return { records, status, saving, saveError, completed, current, init, record }
})

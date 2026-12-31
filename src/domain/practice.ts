import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { bank } from '../content/bank'
import type { Database } from '../storage/database'
import { examRepository, type Records } from '../storage/exams'
import { clone, start, submit, type Attempt, type Changes, type Mode } from './exam'
import type { Question } from './questions'

export const usePractice = defineStore('practice', () => {
  const data = ref<Records>({ attempts: {}, mistakes: {} })
  const busy = ref(false)
  const error = ref('')
  const now = ref(Date.now())
  const attempts = computed(() => Object.values(data.value.attempts).sort((a,b) => b.startedAt.localeCompare(a.startedAt)))
  const drafts = computed(() => attempts.value.filter(a => a.phase !== 'done'))
  const history = computed(() => attempts.value.filter(a => a.phase === 'done')
    .sort((a,b) => b.submittedAt!.localeCompare(a.submittedAt!)))
  const mistakes = computed(() => Object.values(data.value.mistakes).sort((a,b) => a.dueAt.localeCompare(b.dueAt)))
  const due = computed(() => mistakes.value.filter(m => Date.parse(m.dueAt) <= now.value))
  const mastery = computed(() => {
    const latest = history.value.find(a => ['chapter', 'module', 'mixed'].includes(a.paper.mode))
    return latest ? latest.result!.score + '%' : '待测验'
  })
  let repo = examRepository()
  let tail = Promise.resolve()
  let retry: (() => Promise<boolean>) | undefined
  async function init(db?: Database) {
    repo = examRepository(db)
    data.value = await repo.load()
    now.value = Date.now()
  }

  // 输入时马上更新界面，写入依次进入同一队列，交卷不能越过未保存的答案。
  function commit(changes: Changes, create = false, editing = false) {
    const payload = clone(changes)
    const write = async () => {
      try {
        await repo.save(payload, create)
        const a = payload.attempt
        if (a && !editing) data.value.attempts[a.id] = a
        for (const m of payload.mistakes) data.value.mistakes[m.id] = m
        now.value = Date.now()
        error.value = ''
        retry = undefined
        return true
      } catch {
        error.value = '保存失败，请检查存储空间后重试'
        retry = () => commit(payload, create, editing)
        return false
      }
    }
    const result = tail.then(write)
    tail = result.then(() => {})
    return result
  }
  async function exclusive<T>(action: () => Promise<T>) {
    if (busy.value) return
    busy.value = true
    try { return await action() } finally { busy.value = false }
  }
  function begin(mode: Mode, title: string, questions: Question[]) {
    return exclusive(async () => {
      const a = start(mode, title, questions, bank.version)
      if (await commit({ attempt: a, mistakes: [], events: [] }, true)) return a.id
    })
  }
  function edit(a: Attempt, update: () => void) {
    if (busy.value || a.phase === 'done') return
    update()
    return commit({ attempt: a, mistakes: [], events: [] }, false, true)
  }
  function handIn(id: string, checks?: number[]) {
    return exclusive(async () => {
      const a = clone(data.value.attempts[id])
      if (a.phase === 'done') return
      if (a.phase === 'grading') {
        if (!checks) return
        a.answers[a.cursor].checks = checks
        a.answers[a.cursor].assessed = true
      }
      await commit(submit(a, data.value.mistakes))
    })
  }
  function markReason(id: string, reason: string) {
    return exclusive(() => commit({ mistakes: [{ ...data.value.mistakes[id], reason }], events: [] }))
  }
  const retrySave = () => exclusive(async () => retry?.())
  return { data, busy, error, now, drafts, history, mistakes, due, mastery, init, begin, edit, handIn, markReason, retrySave }
})

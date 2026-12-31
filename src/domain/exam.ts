import { subjective, type Question } from './questions'

export const modes = { chapter: '章节测验', module: '模块考试', mixed: '综合考试', practice: '单题练习', review: '错题复习' }
export type Mode = keyof typeof modes
export const targets = { chapter: 10, module: 20, mixed: 40 }
export const rules = {
  version: 1, points: 100, multiple: '选项完全一致才得分',
  blank: '忽略首尾空格及英文大小写', subjective: '按要点等分自评，未答计零分',
}
export interface Answer {
  choices: string[]
  text: string
  marked: boolean
  checks: number[]
  assessed: boolean
}
export interface Snapshot {
  mode: Mode
  title: string
  bankVersion: number
  questions: Question[]
  rules: typeof rules
}
export interface Attempt {
  id: string
  paper: Snapshot
  startedAt: string
  submittedAt?: string
  phase: 'working' | 'grading' | 'done'
  cursor: number
  answers: Answer[]
  result?: { fractions: number[]; score: number }
}
export interface Mistake {
  id: string
  question: Question
  original: Answer
  reason: string
  reviews: number
  streak: number
  dueAt: string
}
export interface ReviewEvent {
  id: string
  mistakeId: string
  correct: boolean
  at: string
}
export interface Changes {
  attempt?: Attempt
  mistakes: Mistake[]
  events: ReviewEvent[]
}
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))
export const answered = (a: Answer) => !!(a.text.trim() || a.choices.length)
export const mistakeId = (q: Question) => q.id + '@' + q.version

export function start(mode: Mode, title: string, questions: Question[], bankVersion: number): Attempt {
  if (!questions.length) throw Error('无法创建空试卷')
  return {
    id: crypto.randomUUID(), startedAt: new Date().toISOString(), cursor: 0, phase: 'working',
    paper: clone({ mode, title, questions, rules, bankVersion }),
    answers: questions.map(() => ({ text: '', marked: false, choices: [], checks: [], assessed: false })),
  }
}

export function grade(q: Question, a: Answer) {
  if (!answered(a)) return 0
  if (subjective(q)) {
    return q.answer.filter((_, i) => a.checks.includes(i)).length / q.answer.length
  }
  if (q.type === 'blank') return Number(q.answer.some(v => v.toLowerCase() === a.text.trim().toLowerCase()))
  return Number(a.choices.length === q.answer.length && q.answer.every(id => a.choices.includes(id)))
}

export function pending(a: Attempt) {
  return a.paper.questions.flatMap((q,i) =>
    subjective(q) && answered(a.answers[i]) && !a.answers[i].assessed ? [i] : [])
}

function review(old: Mistake, correct: boolean, now: Date): Mistake {
  const streak = correct ? old.streak + 1 : 0
  const days = [0, 1, 3, 7, 14][Math.min(streak, 4)]
  return {
    ...old, streak, reviews: old.reviews + 1,
    dueAt: new Date(now.getTime() + days * 86400000).toISOString(),
  }
}

// 第一次确认交卷即锁定原始答案。自评结束后一次性生成成绩与错题变更。
export function submit(input: Attempt, mistakes: Record<string, Mistake>, now = new Date()): Changes {
  const changes: Changes = { mistakes: [], events: [] }
  if (input.phase === 'done') return changes
  const a = clone(input)
  changes.attempt = a
  a.submittedAt ??= now.toISOString()
  const ungraded = pending(a)
  if (ungraded.length) {
    a.phase = 'grading'
    a.cursor = ungraded[0]
    return changes
  }
  a.phase = 'done'
  a.cursor = 0
  const fractions = a.paper.questions.map((q,i) => grade(q, a.answers[i]))
  const total = fractions.reduce((sum, value) => sum + value, 0)
  a.result = { fractions, score: Math.round(total / fractions.length * a.paper.rules.points * 10) / 10 }
  a.paper.questions.forEach((q, i) => {
    const id = mistakeId(q)
    const old = mistakes[id]
    const correct = fractions[i] === 1
    if (a.paper.mode === 'review' && old) {
      changes.mistakes.push(review(old, correct, now))
      changes.events.push({ id: a.id + ':' + id, mistakeId: id, at: now.toISOString(), correct })
    } else if (!correct) {
      changes.mistakes.push({
        id, question: q, original: a.answers[i], reason: old?.reason ?? '',
        reviews: old?.reviews ?? 0, streak: 0, dueAt: now.toISOString(),
      })
    }
  })
  return changes
}

export function elapsed(a: Attempt, now = Date.now()) {
  const seconds = Math.max(0, Math.floor(((a.submittedAt ? Date.parse(a.submittedAt) : now) - Date.parse(a.startedAt)) / 1000))
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':')
}

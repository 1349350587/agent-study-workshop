import { z } from 'zod'
import type { Course } from './course'

export const types = {
  single: '单选', multiple: '多选', boolean: '判断', blank: '填空',
  term: '名词解释', short: '简答', code: '代码阅读', fix: '改错', design: '方案设计', followup: '面试追问',
}
export const levels = ['简单', '中等', '难', '超难']
const text = z.string().trim().min(1)
const version = z.number().int().positive()
const unique = (items: string[]) => new Set(items).size === items.length
const question = z.object({
  id: text, version, moduleId: text, lessonId: text.optional(),
  knowledgeIds: z.array(text).nonempty().refine(unique),
  difficulty: z.number().int().min(1).max(4),
  type: z.enum(Object.keys(types) as (keyof typeof types)[]),
  stem: text, options: z.array(z.object({ id: text, text })),
  answer: z.array(text).nonempty().refine(unique), explanation: text, source: text,
  status: z.enum(['draft', 'verified']),
})
export type Question = z.infer<typeof question>
export const subjective = (q: Question) => !q.options.length && q.type !== 'blank'

export function readBank(input: unknown, modules: Course['modules']) {
  const bank = z.object({
    version,
    knowledge: z.array(z.object({ id: text, name: text, moduleId: text })),
    questions: z.array(question),
  }).parse(input)
  const modulesById = new Map(modules.map(m => [m.id, m]))
  const knowledge = new Map(bank.knowledge.map(k => [k.id, k]))
  if (knowledge.size !== bank.knowledge.length || bank.knowledge.some(k => !modulesById.has(k.moduleId))) {
    throw Error('知识点 ID 重复或所属模块无效')
  }
  if (!unique(bank.questions.map(q => q.id)) || !unique(bank.questions.map(q => q.stem))) {
    throw Error('题目 ID 或题干重复')
  }
  for (const q of bank.questions) {
    const mod = modulesById.get(q.moduleId)
    if (!mod || (q.lessonId && !mod.lessons.some(l => l.id === q.lessonId))
        || q.knowledgeIds.some(id => knowledge.get(id)?.moduleId !== q.moduleId)) {
      throw Error(q.id + ' 课程或知识点引用错误')
    }
    const ids = q.options.map(o => o.id)
    if (['single', 'multiple', 'boolean'].includes(q.type)) {
      if (ids.length < 2 || !unique(ids) || !unique(q.options.map(o => o.text))
        || q.answer.some(a => !ids.includes(a)) || (q.type === 'boolean' && ids.length !== 2)
        || (q.type === 'multiple' ? q.answer.length < 2 : q.answer.length !== 1)) {
        throw Error(q.id + ' 选项或答案无效')
      }
    } else if (ids.length) throw Error(q.id + ' 非选择题不应有选项')
  }
  return bank
}

export interface Filters { moduleId: string; type: string; difficulty: number }
export const emptyFilters = (): Filters => ({ moduleId: '', type: '', difficulty: 0 })
export function matches(q: Question, f: Filters) {
  return (!f.moduleId || q.moduleId === f.moduleId)
    && (!f.type || q.type === f.type) && (!f.difficulty || q.difficulty === f.difficulty)
}

function shuffled<T>(items: T[]) {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// 每十题按 3/4/2/1 分配，优先覆盖没抽过的知识点，再补足缺额。
export function draw(pool: Question[], target: number) {
  const remaining = shuffled(Array.from(new Map(pool.map(q => [q.id, q])).values()))
  const picked: Question[] = []
  const covered = new Map<string, number>()
  const weight = (q: Question) => Math.min(...q.knowledgeIds.map(k => covered.get(k) ?? 0))
  const quotas = [3, 4, 2, 1].map(count => Math.floor(target * count / 10))
  const plan = quotas.flatMap((n, i) => Array<number>(n).fill(i + 1))
  while (remaining.length && picked.length < target) {
    const difficulty = plan[picked.length]
    const candidates = remaining.filter(q => q.difficulty === difficulty)
    if (!candidates.length && difficulty) {
      plan.splice(picked.length, 1)
      continue
    }
    const best = (candidates.length ? candidates : remaining).reduce((a,b) => weight(a) <= weight(b) ? a : b)
    remaining.splice(remaining.indexOf(best), 1)
    best.knowledgeIds.forEach(k => covered.set(k, (covered.get(k) ?? 0) + 1))
    picked.push(best)
  }
  return picked.map(q => ({ ...q, options: q.type === 'boolean' ? q.options : shuffled(q.options) }))
}

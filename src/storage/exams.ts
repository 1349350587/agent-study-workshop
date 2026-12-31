import type { Attempt, Changes, Mistake, ReviewEvent } from '../domain/exam'
import type { Database, Statement } from './database'

export interface Records {
  attempts: Record<string, Attempt>
  mistakes: Record<string, Mistake>
}
interface ExamRepository {
  load(): Promise<Records>
  save(changes: Changes, create?: boolean): Promise<void>
}

const key = 'agent-workshop.exams.v1'
function readPreview(): Records & { events: Record<string, ReviewEvent> } {
  return JSON.parse(localStorage.getItem(key) ?? 'null') ?? { attempts: {}, mistakes: {}, events: {} }
}
const preview: ExamRepository = {
  async load() { return readPreview() },
  async save({ attempt, mistakes, events }) {
    const data = readPreview()
    if (attempt) {
      const old = data.attempts[attempt.id]
      if (old?.phase === 'done') return
      data.attempts[attempt.id] = { ...attempt, paper: old?.paper ?? attempt.paper }
    }
    for (const m of mistakes) data.mistakes[m.id] = m
    for (const e of events) data.events[e.id] = e
    localStorage.setItem(key, JSON.stringify(data))
  },
}

export function examRepository(db?: Database): ExamRepository {
  if (!db) return preview
  return {
    async load() {
      const records: Records = { attempts: {}, mistakes: {} }
      const rows = await db.query('SELECT a.id, a.state, s.paper FROM exam_attempt a JOIN exam_snapshot s ON a.id=s.id')
      for (const row of rows.values ?? []) {
        records.attempts[String(row.id)] = { ...JSON.parse(String(row.state)), paper: JSON.parse(String(row.paper)) }
      }
      const mistakes = await db.query('SELECT id, body FROM mistake')
      for (const row of mistakes.values ?? []) records.mistakes[String(row.id)] = JSON.parse(String(row.body))
      return records
    },
    async save({ attempt, mistakes, events }, create = false) {
      const batch: Statement[] = []
      if (attempt && create) {
        const { paper, ...state } = attempt
        batch.push({ statement: 'INSERT INTO exam_snapshot VALUES (?,?)', values: [attempt.id, JSON.stringify(paper)] })
        batch.push({ statement: 'INSERT INTO exam_attempt VALUES (?,?,0,?)',
          values: [attempt.id, JSON.stringify(state), attempt.startedAt] })
      }
      // 先写错题及复习事件，最后封存成绩。重复提交已封存的试卷时所有语句均为空操作。
      for (const m of mistakes) {
        const guard = attempt ? ' WHERE EXISTS (SELECT 1 FROM exam_attempt WHERE id=? AND done=0)' : ' WHERE 1'
        batch.push({
          statement: 'INSERT INTO mistake SELECT ?,?,?' + guard +
            ' ON CONFLICT(id) DO UPDATE SET body=excluded.body, due_at=excluded.due_at',
          values: [m.id, JSON.stringify(m), m.dueAt, ...(attempt ? [attempt.id] : [])],
        })
      }
      if (attempt && !create) {
        for (const e of events) batch.push({
          statement: 'INSERT INTO review_event SELECT ?,?,id,?,? FROM exam_attempt WHERE id=? AND done=0',
          values: [e.id, e.mistakeId, Number(e.correct), e.at, attempt.id],
        })
        const { paper, ...state } = attempt
        batch.push({
          statement: 'UPDATE exam_attempt SET state=?, done=? WHERE id=? AND done=0',
          values: [JSON.stringify(state), Number(state.phase === 'done'), attempt.id],
        })
      }
      if (batch.length) await db.executeSet(batch, true)
    },
  }
}

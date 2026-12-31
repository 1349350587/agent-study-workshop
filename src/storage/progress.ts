import { Capacitor } from '@capacitor/core'
import { z } from 'zod'
import type { Course } from '../domain/course'
import { migrate, syncCatalog, type Database } from './database'

const entry = z.object({
  lessonId: z.string(), section: z.number().int().nonnegative(),
  completed: z.boolean(), updatedAt: z.iso.datetime(),
})
export type Progress = z.infer<typeof entry>
export interface Repository {
  load(): Promise<Progress[]>
  save(progress: Progress): Promise<void>
}

export function sqliteRepository(db: Database): Repository {
  return {
    async load() {
      const { values } = await db.query('SELECT * FROM lesson_progress ORDER BY updated_at DESC')
      return (values ?? []).map(row => entry.parse({
        lessonId: row.lesson_id, section: row.section,
        completed: row.completed === 1, updatedAt: row.updated_at,
      }))
    },
    async save(p) {
      await db.executeSet([{
        statement: `INSERT INTO lesson_progress VALUES (?, ?, ?, ?) ON CONFLICT(lesson_id)
          DO UPDATE SET section=excluded.section, completed=excluded.completed, updated_at=excluded.updated_at`,
        values: [p.lessonId, p.section, Number(p.completed), p.updatedAt],
      }], true)
    },
  }
}

const previewKey = 'agent-workshop.progress.v1'
const preview: Repository = {
  async load() {
    return entry.array().parse(JSON.parse(localStorage.getItem(previewKey) ?? '[]'))
  },
  async save(p) {
    const other = (await this.load()).filter(row => row.lessonId !== p.lessonId)
    localStorage.setItem(previewKey, JSON.stringify([p, ...other]))
  },
}

async function connect() {
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite')
  const manager = new SQLiteConnection(CapacitorSQLite)
  await manager.checkConnectionsConsistency()
  const db = await manager.createConnection('agent_study', false, 'no-encryption', 1, false)
  await db.open()
  return db
}

let connection: ReturnType<typeof connect> | undefined
export async function openDatabase(course: Course) {
  if (!Capacitor.isNativePlatform()) return undefined
  connection ??= connect().catch(error => {
    connection = undefined
    throw error
  })
  const db = await connection
  await migrate(db)
  await syncCatalog(db, course)
  return db
}

export function progressRepository(db?: Database): Repository {
  return db ? sqliteRepository(db) : preview
}

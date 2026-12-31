import type { Course } from '../domain/course'

export interface Statement { statement: string; values: (number | string)[] }
export interface Database {
  query(sql: string): Promise<{ values?: Record<string, unknown>[] }>
  executeSet(batch: Statement[], transaction: boolean): Promise<unknown>
}

// 插件管理 PRAGMA user_version；应用迁移单独记账。
const migrations = [
  [
    'CREATE TABLE course_module (id TEXT PRIMARY KEY, title TEXT NOT NULL, content_version INTEGER NOT NULL)',
    `CREATE TABLE lesson (
      id TEXT PRIMARY KEY, module_id TEXT NOT NULL REFERENCES course_module(id),
      title TEXT NOT NULL, version INTEGER NOT NULL
    )`,
    'CREATE INDEX lesson_module ON lesson(module_id)',
    `CREATE TABLE lesson_progress (
      lesson_id TEXT PRIMARY KEY REFERENCES lesson(id),
      section INTEGER NOT NULL CHECK(section >= 0),
      completed INTEGER NOT NULL CHECK(completed IN (0, 1)),
      updated_at TEXT NOT NULL
    )`,
    'CREATE INDEX progress_recent ON lesson_progress(updated_at DESC)',
  ],
  [
    "CREATE TABLE exam_snapshot (id TEXT PRIMARY KEY, paper TEXT NOT NULL)",
    `CREATE TABLE exam_attempt (
      id TEXT PRIMARY KEY REFERENCES exam_snapshot(id), state TEXT NOT NULL,
      done INTEGER NOT NULL CHECK(done IN (0, 1)), started_at TEXT NOT NULL
    )`,
    "CREATE INDEX exam_recent ON exam_attempt(done, started_at DESC)",
    "CREATE TABLE mistake (id TEXT PRIMARY KEY, body TEXT NOT NULL, due_at TEXT NOT NULL)",
    "CREATE INDEX mistake_due ON mistake(due_at)",
    `CREATE TABLE review_event (
      id TEXT PRIMARY KEY, mistake_id TEXT NOT NULL REFERENCES mistake(id),
      attempt_id TEXT NOT NULL REFERENCES exam_attempt(id), correct INTEGER NOT NULL, at TEXT NOT NULL
    )`,
    "CREATE INDEX review_by_mistake ON review_event(mistake_id, at)",
  ],
]

export async function migrate(db: Database) {
  await db.executeSet([{
    statement: 'CREATE TABLE IF NOT EXISTS schema_migration (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)',
    values: [],
  }], true)
  const result = await db.query('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migration')
  const installed = Number(result.values?.[0]?.version)
  if (!Number.isInteger(installed) || installed < 0 || installed > migrations.length) {
    throw Error('数据库版本不兼容')
  }
  for (let i = installed; i < migrations.length; i++) {
    const batch: Statement[] = migrations[i].map(statement => ({ statement, values: [] }))
    batch.push({ statement: 'INSERT INTO schema_migration VALUES (?, ?)', values: [i + 1, new Date().toISOString()] })
    await db.executeSet(batch, true)
  }
}

export async function syncCatalog(db: Database, course: Course) {
  const batch: Statement[] = []
  for (const mod of course.modules) {
    batch.push({
      statement: `INSERT INTO course_module VALUES (?, ?, ?) ON CONFLICT(id)
        DO UPDATE SET title=excluded.title, content_version=excluded.content_version`,
      values: [mod.id, mod.title, course.version],
    })
    for (const lesson of mod.lessons) {
      batch.push({
        statement: `INSERT INTO lesson VALUES (?, ?, ?, ?) ON CONFLICT(id)
          DO UPDATE SET module_id=excluded.module_id, title=excluded.title, version=excluded.version`,
        values: [lesson.id, mod.id, lesson.title, lesson.version],
      })
    }
  }
  if (batch.length) await db.executeSet(batch, true)
}

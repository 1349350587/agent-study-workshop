import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bank } from '../src/content/bank'
import { examRepository } from '../src/storage/exams'
import { clone, start, submit } from '../src/domain/exam'
import { course } from '../src/content'
import { migrate, syncCatalog, type Database } from '../src/storage/database'
import { sqliteRepository } from '../src/storage/progress'

describe('SQLite 迁移与课程升级', () => {
  let raw: DatabaseSync
  const db: Database = {
    async query(sql) {
      return { values: raw.prepare(sql).all() }
    },
    async executeSet(batch, transaction) {
      expect(transaction).toBe(true)
      raw.exec('BEGIN')
      try {
        for (const { statement, values } of batch) raw.prepare(statement).run(...values)
        raw.exec('COMMIT')
      } catch (error) {
        raw.exec('ROLLBACK')
        throw error
      }
    },
  }

  beforeEach(() => { raw = new DatabaseSync(':memory:') })
  afterEach(() => raw.close())

  it('首次安装、重复启动和内容更新都保留唯一进度', async () => {
    await migrate(db)
    await syncCatalog(db, course)
    const repo = sqliteRepository(db)
    const record = {
      lessonId: course.lessons[0].id, section: 3,
      completed: false, updatedAt: new Date().toISOString(),
    }
    await repo.save({ ...record, section: 0 })
    await repo.save(record)
    await migrate(db)
    await syncCatalog(db, { ...course, version: course.version + 1 })
    expect(raw.prepare('SELECT * FROM schema_migration').all()).toHaveLength(2)
    expect(raw.prepare('SELECT content_version FROM course_module LIMIT 1').get()?.content_version).toBe(course.version + 1)
    expect(await sqliteRepository(db).load()).toEqual([record])
    await repo.save({ ...record, completed: true })
    expect((await repo.load())[0].completed).toBe(true)
  })

  it('迁移失败时回滚同批 DDL，不记录成功版本，可重试', async () => {
    raw.exec('CREATE TABLE lesson (id TEXT)')
    await expect(migrate(db)).rejects.toThrow(/already exists/)
    expect(raw.prepare('SELECT * FROM schema_migration').all()).toEqual([])
    expect(raw.prepare("SELECT name FROM sqlite_master WHERE name='course_module'").get()).toBeUndefined()
    raw.exec('DROP TABLE lesson')
    await migrate(db)
    expect(raw.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    expect(() => raw.exec("INSERT INTO lesson_progress VALUES ('unknown',0,0,'now')")).toThrow(/FOREIGN KEY/)
  })

  it('恢复草稿和快照，题库与答案变动不会改写已交卷成绩', async () => {
    await migrate(db)
    const repo = examRepository(db)
    const q = clone(bank.questions.find(q => q.type === 'multiple')!)
    const a = start('chapter', '章节测验', [q], bank.version)
    await repo.save({ attempt: a, mistakes: [], events: [] }, true)
    a.answers[0].choices = q.answer.slice().reverse()
    a.answers[0].marked = true
    await repo.save({ attempt: a, mistakes: [], events: [] })
    q.version++
    q.options.reverse()
    q.answer = []
    await migrate(db)
    const saved = (await examRepository(db).load()).attempts[a.id]
    expect(saved).toEqual(a)
    const result = submit(saved, {})
    await repo.save(result)
    saved.answers[0].choices = []
    await repo.save(submit(saved, {}))
    const history = await repo.load()
    expect(history.attempts[a.id].result?.score).toBe(100)
    expect(history.mistakes).toEqual({})
  })

  it('重复交卷不会重复安排复习，事件写入失败时成绩与错题一起回滚', async () => {
    await migrate(db)
    const repo = examRepository(db)
    const q = bank.questions.find(q => q.type === 'single')!
    const first = start('practice', '练习', [q], bank.version)
    await repo.save({ attempt: first, mistakes: [], events: [] }, true)
    const wrong = submit(first, {})
    await repo.save(wrong)
    const review = start('review', '复习', [q], bank.version)
    await repo.save({ attempt: review, mistakes: [], events: [] }, true)
    review.answers[0].choices = q.answer
    const changes = submit(review, (await repo.load()).mistakes)
    const invalid = clone(changes)
    invalid.events[0].mistakeId = 'unknown'
    await expect(repo.save(invalid)).rejects.toThrow(/FOREIGN KEY/)
    const id = wrong.mistakes[0].id
    const restored = await repo.load()
    expect(restored.attempts[review.id].phase).toBe('working')
    expect(restored.mistakes[id].reviews).toBe(0)
    await repo.save(changes)
    await repo.save(changes)
    await repo.save(wrong)
    expect((await repo.load()).mistakes[id]).toEqual(changes.mistakes[0])
    expect(raw.prepare('SELECT * FROM review_event').all()).toHaveLength(1)
  })

  it('遇到更高数据库版本时拒绝降级写入', async () => {
    await migrate(db)
    raw.exec("INSERT INTO schema_migration VALUES (99,'future')")
    await expect(migrate(db)).rejects.toThrow('数据库版本不兼容')
  })
})

import { z } from 'zod'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const label = z.string().trim().min(1)
const positive = z.number().int().positive()
const catalog = z.object({
  version: positive,
  modules: z.array(z.object({
    id, title: label, topics: label,
    lessons: z.array(z.object({
      id, version: positive, title: label, subtitle: label, minutes: positive,
    })),
  })),
})

export function parseSections(source: string) {
  const parts = source.trim().split(/^## (.+)$/m)
  if (parts.shift()?.trim() || parts.length < 2) throw Error('请用二级标题分节')
  const sections = []
  const names = new Set<string>()
  for (let i = 0; i < parts.length; i += 2) {
    const title = parts[i].trim()
    const [body, solution, extra] = parts[i + 1].trim().split(/^---$/m)
    if (!title || names.has(title) || !body.trim() || extra !== undefined || solution?.trim() === '') {
      throw Error('小节重复、缺失或解析分隔错误：' + title)
    }
    names.add(title)
    sections.push({ title, body: body.trim(), solution: solution?.trim() })
  }
  if (!sections.at(-1)?.solution) throw Error('章末需要自测和解析')
  return sections
}

export function readCourse(input: unknown, files: Record<string, string>) {
  const data = catalog.parse(input)
  const seen = new Set<string>()
  const remaining = new Set(Object.keys(files))
  function unique(key: string) {
    if (seen.has(key)) throw Error('重复 ID：' + key)
    seen.add(key)
  }
  const modules = data.modules.map(mod => {
    unique(mod.id)
    const lessons = mod.lessons.map(lesson => {
      unique(lesson.id)
      const path = './lessons/' + lesson.id + '.md'
      if (!remaining.delete(path)) throw Error('缺少文件：' + path)
      const sections = parseSections(files[path])
      return { ...lesson, moduleId: mod.id, sections }
    })
    return { ...mod, lessons }
  })
  if (remaining.size) throw Error('存在未登记课程：' + [...remaining].join(', '))
  return { version: data.version, modules, lessons: modules.flatMap(m => m.lessons) }
}

export type Course = ReturnType<typeof readCourse>
export type Lesson = Course['lessons'][number]

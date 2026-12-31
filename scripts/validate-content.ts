import data from "../src/content/questions.json"
import { readBank } from "../src/domain/questions"
import { readdirSync, readFileSync } from 'node:fs'
import catalog from '../src/content/catalog.json'
import { readCourse } from '../src/domain/course'

const files: Record<string, string> = {}
for (const file of readdirSync('src/content/lessons').filter(f => f.endsWith('.md'))) {
  const source = readFileSync('src/content/lessons/' + file, 'utf8')
  const fences = source.match(/^```.*$/gm) ?? []
  if (fences.length % 2 || fences.some((f, i) => i % 2 ? f !== '```' : !/^```(python|typescript|ts|sql|text)$/.test(f))) {
    throw Error('代码围栏或语言不合法：' + file)
  }
  if (/!\[.*?\]\(/.test(source)) throw Error('课程不支持外部图片：' + file)
  files['./lessons/' + file] = source
}
const { modules, lessons, version } = readCourse(catalog, files)
if (!lessons.length) throw Error('尚无可学习的章节')
console.log(`内容 v${version}，${modules.length} 个模块，${lessons.length} 章，${lessons.reduce((n, l) => n + l.sections.length, 0)} 节`)
const bank = readBank(data, modules)
if (!bank.questions.length) throw Error('题库为空')
console.log(`题库 v${bank.version}，${bank.questions.length} 题，${bank.knowledge.length} 个知识点，${bank.questions.filter(q => q.status === 'draft').length} 题待人工审核`)

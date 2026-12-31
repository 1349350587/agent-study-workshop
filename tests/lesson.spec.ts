// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { course } from '../src/content'
import { parseSections, readCourse } from '../src/domain/course'
import { useStudy } from '../src/domain/study'
import Markdown from '../src/ui/Markdown.vue'

it('拒绝重复模块、丢失的课程文件和缺少解析的章节', () => {
  const mod = { id: 'intro', title: '基础', topics: '程序设计', lessons: [] }
  expect(() => readCourse({ version: 1, modules: [mod, mod] }, {})).toThrow('重复 ID')
  expect(() => readCourse(course, {})).toThrow('缺少文件')
  expect(() => parseSections('## 自测\n问题')).toThrow('解析')
})

it('原始 HTML 与图片不会成为可执行标签，代码高亮后原文不变', () => {
  const code = 'print("<img src=x>")'
  const wrapper = mount(Markdown, { props: {
    text: '<script>bad()</script>\n\n![外部图片](https://example.org/a.png)\n\n```python\n' + code + '\n```',
  } })
  expect(wrapper.find('script,img').exists()).toBe(false)
  expect(wrapper.get('pre code').text()).toBe(code)
  expect(wrapper.find('.hljs-string').exists()).toBe(true)
})

it('切换小节可恢复位置，回顾不会清除完成标记', async () => {
  localStorage.clear()
  setActivePinia(createPinia())
  const first = useStudy()
  await first.init()
  const lesson = course.lessons[0]
  expect(await first.record(lesson, 1)).toBe(true)
  setActivePinia(createPinia())
  const reopened = useStudy()
  await reopened.init()
  expect(reopened.records[lesson.id].section).toBe(1)
  expect(reopened.completed).toBe(0)
  await reopened.record(lesson, lesson.sections.length - 1, true)
  await reopened.record(lesson, 0)
  expect(reopened.completed).toBe(1)
})

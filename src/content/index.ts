import catalog from './catalog.json'
import { readCourse } from '../domain/course'

const files = import.meta.glob<string>('./lessons/*.md', {
  eager: true, query: '?raw', import: 'default',
})

export const course = readCourse(catalog, files)

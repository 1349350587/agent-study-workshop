import data from './questions.json'
import { course } from './index'
import { readBank } from '../domain/questions'

export const bank = readBank(data, course.modules)
export const moduleNames = Object.fromEntries(course.modules.map(m => [m.id, m.title]))
export const knowledgeNames = Object.fromEntries(bank.knowledge.map(k => [k.id, k.name]))

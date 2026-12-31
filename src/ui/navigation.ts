import { BookOpen, ClipboardList, MessagesSquare, BookX, UserRound } from '@lucide/vue'

export const tabs = [
  { path: '/', title: '学习', icon: BookOpen },
  { path: '/bank', title: '题库', icon: ClipboardList },
  { path: '/interview', title: '面试', icon: MessagesSquare, description: '面试练习和项目追问正在准备中。' },
  { path: '/mistakes', title: '错题', icon: BookX },
  { path: '/profile', title: '我的', icon: UserRound },
]

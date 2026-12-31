<script setup lang="ts">
import { computed, ref } from 'vue'
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/core'
import python from 'highlight.js/lib/languages/python'
import typescript from 'highlight.js/lib/languages/typescript'
import sql from 'highlight.js/lib/languages/sql'
import { Copy, Check } from '@lucide/vue'

const props = defineProps<{ text: string }>()
const md = new MarkdownIt({ html: false }).disable(['image', 'link', 'autolink'])
const languages = { python, typescript, sql }
for (const [name, language] of Object.entries(languages)) hljs.registerLanguage(name, language)

const blocks = computed(() => {
  const result: { html: string; code?: string; language?: string }[] = []
  const env = {}
  const tokens = md.parse(props.text, env)
  let start = 0
  function prose(end: number) {
    if (end > start) result.push({ html: md.renderer.render(tokens.slice(start, end), md.options, env) })
  }
  tokens.forEach((token, i) => {
    if (token.type !== 'fence' || token.level !== 0) return
    prose(i)
    const language = token.info.trim().toLowerCase()
    const code = token.content.trimEnd()
    const html = hljs.getLanguage(language)
      ? hljs.highlight(code, { language }).value : md.utils.escapeHtml(code)
    result.push({ language, code, html })
    start = i + 1
  })
  prose(tokens.length)
  return result
})
const copied = ref(-1)
const failed = ref(-1)
async function copy(code: string, index: number) {
  failed.value = copied.value = -1
  try {
    const { Clipboard } = await import("@capacitor/clipboard")
    await Clipboard.write({ string: code })
    copied.value = index
  } catch {
    failed.value = index
  }
}
</script>

<template>
  <template v-for="(block, i) in blocks" :key="i">
    <div v-if="block.code === undefined" class="prose" v-html="block.html" />
    <figure v-else class="snippet">
      <figcaption>
        {{ block.language === 'text' ? '输出' : block.language }}
        <button aria-live="polite" @click="copy(block.code, i)">
          <component :is="copied === i ? Check : Copy" :size="16" />
          {{ copied === i ? '已复制' : failed === i ? '请长按选取' : '复制' }}
        </button>
      </figcaption>
      <pre tabindex="0"><code v-html="block.html" /></pre>
    </figure>
  </template>
</template>

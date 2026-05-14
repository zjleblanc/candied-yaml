import hljs from 'highlight.js/lib/core'
import yaml from 'highlight.js/lib/languages/yaml'

let yamlRegistered = false

function ensureYamlLanguage() {
  if (!yamlRegistered) {
    hljs.registerLanguage('yaml', yaml)
    yamlRegistered = true
  }
}

/** Returns HTML fragments with `hljs-*` spans (safe for innerHTML — hljs escapes text). */
export function highlightYamlToHtml(source: string): string {
  ensureYamlLanguage()
  return hljs.highlight(source, { language: 'yaml', ignoreIllegals: true }).value
}

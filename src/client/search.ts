export {}
const modal = document.querySelector<HTMLDialogElement>('#finder')!
const form = modal.querySelector('form')!
const field = form.querySelector('input')!
const results = modal.querySelector<HTMLElement>('.results')!
const modes = modal.querySelectorAll<HTMLButtonElement>('[data-mode]')
const status = modal.querySelector('#count')!
const base = document.documentElement.dataset.base!
type Entry = [string, string, string, string, string[]?]
let index: Promise<Entry[]> | undefined
let body: Promise<Record<string, string>> | undefined
let full = false,
  token = 0,
  highlight = -1
const tidy = (s: string) => s.toLowerCase().replace(/[\s·（）():：]/g, '')
const get = async (part: string) => {
  if (location.protocol === 'file:') {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script')
      tag.src = base + 'search/' + part + '.js'
      tag.onload = () => resolve(Reflect.get(window, 'dao_' + part))
      tag.onerror = reject
      document.head.append(tag)
    })
  }
  const response = await fetch(base + 'search/' + part + '.json')
  if (!response.ok) throw Error('搜索索引不可用')
  return response.json()
}
function create<K extends keyof HTMLElementTagNameMap>(tag: K, txt: string) {
  const el = document.createElement(tag)
  el.textContent = txt
  return el
}
function setMode(state: boolean) {
  full = state
  for (const b of modes) b.setAttribute('aria-pressed', String((b.dataset.mode === 'full') === state))
}
async function update() {
  const turn = ++token,
    q = tidy(field.value)
  results.replaceChildren()
  status.textContent = ''
  highlight = -1
  if (!q) {
    for (const word of full
      ? ['体力恢复', '集真赤', '魔法 伤害减免']
      : ['黄泉', '骷髅指挥官之剑', '王珏', '75 层', '机兵降临']) {
      const b = create('button', word)
      b.onclick = () => {
        field.value = word
        update()
        field.focus()
      }
      results.append(b)
    }
    return
  }
  status.textContent = '正在查找…'
  try {
    const data: Entry[] = await (index ??= get('names'))
    if (turn !== token) return
    const content = full ? await (body ??= get('text') as Promise<Record<string, string>>) : undefined
    if (turn !== token) return
    const terms = field.value.trim().split(/\s+/).map(tidy)
    const hits = []
    for (const [name, target, cat, key, codes] of data) {
      const label = tidy(name),
        extra = tidy(key)
      const txt = content?.[target] || ''
      const score =
        label === q
          ? 100
          : (extra === q && cat !== '技能') || codes?.some((id) => tidy(id) === q)
            ? 95
            : label.startsWith(q)
              ? 90
              : label.includes(q)
                ? 80
                : txt && terms.every((t) => tidy(txt).includes(t))
                  ? 40
                  : 0
      if (score) hits.push({ name, target, cat, key, txt, score: score + (cat === '直达' ? 1 : 0) })
    }
    const seen = new Set()
    for (const item of hits.sort((a, b) => b.score - a.score)) {
      if (seen.has(item.target)) continue
      seen.add(item.target)
      const [key, id] = item.target.split('#')
      const a = create('a', '')
      a.href =
        base +
        (key ? key + '/' : '') +
        (location.protocol === 'file:' ? 'index.html' : '') +
        (id ? '#' + id : '')
      const title = create('span', item.name)
      a.append(create('small', item.cat), title)
      if (item.txt) {
        const pos = Math.max(0, item.txt.toLowerCase().indexOf(terms[0]) - 17)
        title.append(create('small', (pos ? '…' : '') + item.txt.slice(pos, pos + 70) + '…'))
      } else if (item.key) title.append(create('small', item.key))
      a.onclick = () => modal.close()
      results.append(a)
      if (seen.size === 50) break
    }
    status.textContent = (seen.size === 50 ? '前 ' : '') + seen.size + ' 条'
    if (!seen.size) results.append(create('p', full ? '没有匹配的正文。' : '没有匹配的条目，试试查全文。'))
  } catch {
    index = body = undefined
    if (turn === token) status.textContent = '索引加载失败，请重试'
  }
}
function open() {
  if (!modal.open) modal.showModal()
  field.focus()
  field.select()
  update()
}
for (const b of modes)
  b.onclick = () => {
    setMode(b.dataset.mode === 'full')
    field.focus()
    update()
  }
document.querySelectorAll<HTMLElement>('[data-open-search]').forEach((b) => (b.onclick = open))
field.oninput = () => {
  update()
}
form.onsubmit = (e) => {
  e.preventDefault()
  results.querySelectorAll('a')[Math.max(0, highlight)]?.click()
}
window.addEventListener('keydown', (e) => {
  if (e.isComposing) return
  if (
    !document.querySelector('dialog[open]') &&
    ((e.key === '/' && !(e.target as HTMLElement).closest('input,textarea')) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))
  ) {
    e.preventDefault()
    open()
    return
  }
  if (!modal.open || e.target !== field || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
  const links = results.querySelectorAll('a'),
    n = links.length
  if (!n) return
  e.preventDefault()
  highlight = e.key === 'ArrowDown' ? (highlight + 1) % n : (highlight <= 0 ? n : highlight) - 1
  links.forEach((a, i) => a.classList.toggle('active', i === highlight))
  links[highlight].scrollIntoView({ block: 'nearest' })
})
const query = new URLSearchParams(location.search).get('q')
if (query) {
  field.value = query
  setMode(true)
  open()
}

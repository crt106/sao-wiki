import './search'
import './gates'
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const html = document.documentElement
const nav = $('#nav'),
  menu = $('#menu')
function toggleNav(show: boolean) {
  nav.classList.toggle('open', show)
  menu.setAttribute('aria-expanded', String(show))
}
const appearance = $<HTMLDetailsElement>('#appearance')
const summary = appearance.querySelector('summary')!
const choices = appearance.querySelectorAll<HTMLButtonElement>('[data-theme-option]')
function offlineUrl(href: string) {
  const target = new URL(href)
  target.searchParams.set('view', html.dataset.view!)
  target.searchParams.set('theme', html.dataset.preference!)
  return target.href
}
function savePreference(name: 'theme' | 'view', value: string) {
  try {
    localStorage.setItem('dao:' + name, value)
  } catch {}
  // file:// 下把本页和下一页的参数保持一致，刷新时不会退回旧主题。
  if (location.protocol === 'file:') {
    try {
      history.replaceState(history.state, '', offlineUrl(location.href))
    } catch {}
  }
}
function updateChoice() {
  for (const button of choices) {
    const selected = button.dataset.themeOption === html.dataset.preference
    button.setAttribute('aria-pressed', String(selected))
    if (selected) summary.setAttribute('aria-label', '切换主题，当前' + button.textContent.trim())
  }
}
updateChoice()
for (const button of choices) {
  button.onclick = () => {
    const mode = button.dataset.themeOption!
    html.dataset.preference = mode
    html.dispatchEvent(new Event('dao:theme'))
    savePreference('theme', mode)
    updateChoice()
    appearance.open = false
    summary.focus({ preventScroll: true })
  }
}
appearance.ontoggle = () => {
  if (appearance.open) toggleNav(false)
}
appearance.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !appearance.contains(event.relatedTarget as Node)) appearance.open = false
})
menu.onclick = () => toggleNav(!nav.classList.contains('open'))
document.addEventListener('click', (e) => {
  if (!appearance.contains(e.target as Node)) appearance.open = false
  if (!(e.target as HTMLElement).closest('.mast')) toggleNav(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  toggleNav(false)
  if (appearance.open) {
    appearance.open = false
    summary.focus({ preventScroll: true })
  }
})
$('#view').onclick = () => {
  html.dataset.view = html.dataset.view === 'ink' ? 'paper' : 'ink'
  savePreference('view', html.dataset.view)
}
// 文件协议下存储可能按每个 HTML 隔离。
if (location.protocol === 'file:') {
  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]')
      if (
        !link ||
        link.protocol !== 'file:' ||
        !link.pathname.endsWith('.html') ||
        link.getAttribute('href')?.startsWith('#')
      )
        return
      link.href = offlineUrl(link.href)
    },
    true,
  )
}
const art = $<HTMLDialogElement>('#artwork')
const photo = art.querySelector('img')!
for (const a of document.querySelectorAll<HTMLAnchorElement>('.zoom,[data-zoom]')) {
  a.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    photo.alt = a.querySelector('img')?.alt || document.title
    photo.src = a.href
    art.showModal()
  }
}
art.onclose = () => photo.removeAttribute('src')
for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector<HTMLElement>('[data-close]')!.onclick = () => modal.close()
  modal.onclick = (e) => {
    const r = modal.getBoundingClientRect()
    if (
      e.target === modal &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      modal.close()
  }
}
const tabs = document.querySelectorAll<HTMLButtonElement>('.ranges button')
const ranges = document.querySelectorAll<HTMLElement>('.stops')
tabs.forEach(
  (b, n) =>
    (b.onclick = () => {
      ranges.forEach((g, j) => {
        g.hidden = j !== n
        tabs[j].setAttribute('aria-pressed', String(j === n))
      })
    }),
)
function anchor() {
  const el = document.getElementById(decodeURIComponent(location.hash.slice(1)))
  if (el instanceof HTMLDetailsElement) {
    el.open = true
    el.scrollIntoView()
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.side a,.stops a')) {
    a.classList.toggle('here', !!a.hash && a.hash === location.hash && a.pathname === location.pathname)
  }
}
addEventListener('hashchange', anchor)
anchor()
document.querySelectorAll<HTMLAnchorElement>('.skills a,.skill-link').forEach(
  (a) =>
    (a.onclick = () => {
      const d = document.getElementById(a.hash.slice(1))
      if (d instanceof HTMLDetailsElement) d.open = true
    }),
)
for (const box of document.querySelectorAll<HTMLElement>('[data-filter]')) {
  const input = document.createElement('input')
  input.type = 'search'
  input.className = 'filter'
  input.placeholder = box.dataset.filter || '筛选本表 · 名称、属性、特效或 ID'
  input.setAttribute('aria-label', '筛选本表')
  const rows = [...box.querySelectorAll<HTMLTableRowElement>('tbody tr')]
  const quality = [...box.querySelectorAll('th')].findIndex((th) => th.textContent === '品质')
  const filter = document.createElement('div')
  filter.className = 'filter-bar'
  const select = document.createElement('select')
  select.setAttribute('aria-label', '按品质筛选')
  const lines = rows.map((tr) => ({
    tr,
    grade: tr.cells[quality]?.textContent.trim() || '',
    value: (
      tr.textContent +
      ' ' +
      (tr.querySelector('[data-code]')?.getAttribute('data-code') || '')
    ).toLowerCase(),
  }))
  filter.append(input)
  if (quality >= 0) {
    select.add(new Option('全部品质', ''))
    for (const grade of new Set(lines.map((r) => r.grade).filter(Boolean)))
      select.add(new Option(grade, grade))
    filter.append(select)
  }
  const count = document.createElement('output')
  filter.append(count)
  function update() {
    let total = 0
    for (const { tr, value, grade } of lines) {
      tr.hidden =
        !value.includes(input.value.trim().toLowerCase()) || (!!select.value && grade !== select.value)
      if (!tr.hidden) total++
    }
    count.textContent = total + ' 条'
  }
  input.oninput = select.onchange = update
  box.before(filter)
  update()
}
if (document.querySelector('.hero-list')) {
  const input = document.createElement('input')
  input.type = 'search'
  input.className = 'filter'
  input.placeholder = '按名字、定位或英雄 ID 查找'
  input.setAttribute('aria-label', '筛选全部英雄')
  const bar = document.createElement('div')
  bar.className = 'filter-bar'
  const output = document.createElement('output')
  bar.append(input, output)
  $('.select-guide').after(bar)
  const groups = [...document.querySelectorAll<HTMLTableElement>('.hero-list table[data-group]')]
  input.oninput = () => {
    let total = 0
    for (const table of groups) {
      const needle = input.value.toLowerCase().replace(/\s/g, '')
      for (const row of table.tBodies[0].rows) {
        const id = row.querySelector<HTMLElement>('[data-code]')?.dataset.code || ''
        row.hidden = !(table.dataset.group + row.textContent + id)
          .toLowerCase()
          .replace(/\s/g, '')
          .includes(needle)
        if (!row.hidden) total++
      }
      table.parentElement!.hidden = !table.querySelector('tbody tr:not([hidden])')
    }
    output.textContent = total + ' 名'
  }
  input.dispatchEvent(new Event('input'))
}
for (const heading of document.querySelectorAll<HTMLElement>('.prose :is(h2,h3)[id]')) {
  const a = document.createElement('a')
  a.className = 'permalink'
  a.href = '#' + heading.id
  a.setAttribute('aria-label', '链接到' + heading.textContent)
  heading.append(a)
}
for (const pre of document.querySelectorAll('pre')) {
  const button = document.createElement('button')
  button.textContent = '复制'
  button.className = 'copy'
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.innerText)
      button.textContent = '已复制'
    } catch {
      button.textContent = '请手动复制'
    }
  }
  pre.after(button)
}

// 以清单中的游戏名称存储，避免把线上、子目录和离线版的链接当成不同的目标。
const list = document.querySelector<HTMLElement>('.gate-list')
if (list) {
  const tools = list.querySelector<HTMLElement>('.gate-tools')!
  const meter = tools.querySelector('progress')!
  const count = tools.querySelector('output')!
  const remaining = tools.querySelector('input')!
  const clear = tools.querySelector('button')!
  const warning = tools.querySelector('small')!
  const key = 'dao:gates:2.62'
  const done = new Set<string>()
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(saved)) saved.forEach((name) => done.add(name))
  } catch {
    warning.hidden = false
  }

  const rows = [...list.querySelectorAll<HTMLLIElement>(':scope > ul > li')].map((li, index) => {
    const link = li.querySelector('a')!
    const name = link.textContent.trim()
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.checked = done.has(name)
    check.setAttribute('aria-label', '已击败' + name)
    const label = document.createElement('label')
    check.id = 'boss-' + index
    label.htmlFor = check.id
    label.textContent = link.nextSibling?.textContent?.trim() ?? ''
    link.nextSibling?.remove()
    li.prepend(check)
    li.append(label)
    return { li, check, name }
  })
  meter.max = rows.length
  function update(persist = false) {
    const checked = []
    for (const { li, check, name } of rows) {
      if (check.checked) checked.push(name)
      li.hidden = remaining.checked && check.checked
    }
    meter.value = checked.length
    count.textContent = checked.length === rows.length
      ? '全部击破 · ' + rows.length + ' 项'
      : '已击破 ' + checked.length + ' / ' + rows.length
    clear.disabled = !checked.length
    if (persist) {
      try {
        localStorage.setItem(key, JSON.stringify(checked))
        warning.hidden = true
      } catch {
        warning.hidden = false
      }
    }
  }
  list.addEventListener('change', (event) => update(event.target !== remaining))
  clear.onclick = () => {
    if (!window.confirm('清空这份首领清单的所有勾选？游戏存档不受影响。')) return
    for (const { check } of rows) check.checked = false
    remaining.checked = false
    update(true)
  }
  tools.hidden = false
  update()
}

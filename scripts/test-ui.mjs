// 本地测试将浏览器请求映射到构建目录，投票只读写内存，外部调用全部拦截。
import { chromium } from 'playwright'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { base, output, review } from './prepare.mjs'

const browser = await chromium.launch({ channel: process.env.WIKI_BROWSER || 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
const origin = 'https://wiki.test'
const failures = [],
  requests = new Set()
let vote
page.setDefaultTimeout(6000)
page.on('pageerror', (e) => failures.push(e.message))
await page.route('**/*', (r) => {
  const u = new URL(r.request().url())
  if (u.protocol === 'file:') return r.continue()
  if (u.origin !== origin) return r.abort()
  if (u.pathname === '/vote-api/api/votes') {
    if (r.request().method() === 'POST') vote = r.request().postDataJSON().hero
    return r.fulfill({ json: { results: vote ? [{ hero: vote, votes: 1 }] : [], voted: vote ? [vote] : [] } })
  }
  const key =
    decodeURIComponent(u.pathname.slice(base.length)) + (u.pathname.endsWith('/') ? 'index.html' : '')
  requests.add(key)
  const path = join(output, key)
  if (!u.pathname.startsWith(base) || !existsSync(path)) {
    failures.push(u.pathname)
    return r.abort()
  }
  return r.fulfill({ path })
})
const open = (slug) => page.goto(origin + base + (slug ? slug + '/' : ''))
const first = (s) => page.locator(s).first()
const press = (s) => first(s).click()
async function theme(choice) {
  await press('#appearance summary')
  await press('[data-theme-option="' + choice + '"]')
  assert.equal(await first('html').getAttribute('data-preference'), choice)
  assert.equal(await first('#appearance [aria-pressed=true]').getAttribute('data-theme-option'), choice)
  assert(!(await first('#appearance').evaluate((panel) => panel.open)))
}
async function appearance(color, layout) {
  await page.waitForFunction((c) => document.documentElement.dataset.theme === c, color)
  assert.equal(await first('html').evaluate((el) => getComputedStyle(el).colorScheme), color)
  assert.equal(await first('html').getAttribute('data-view'), layout)
  assert.equal(await page.locator('#appearance summary svg:visible').count(), 1)
}
const search = async (q) => {
  await first('#finder input').fill(q)
  await first('.results a').waitFor()
}
const hero = 'heroes/雷电_忘川守_芽衣_刺客'
const stage = first('#void-cut')
async function waitForCut() {
  await first('#void-cut[open] canvas').waitFor()
  assert.equal(await page.locator('#void-cut canvas').count(), 1)
}
async function waitForReading() {
  await stage.waitFor({ state: 'hidden', timeout: 10000 })
  await first('#void-cut canvas').waitFor({ state: 'detached' })
  assert(await stage.locator('audio').evaluate((audio) => audio.paused))
}
try {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await open('')
  assert(![...requests].some((k) => k.includes('search/') || k.includes('hero-vote')))
  assert.equal(await page.locator('.portals svg.game-icon path').count(), 5)
  assert(await first('.brand [data-icon=winged-sword]').isVisible())
  assert(await first('.tools .lucide-search').isVisible())
  const credit = readFileSync(join(output, 'art/icons.txt'), 'utf8')
  for (const [icon, author] of Object.entries(JSON.parse(readFileSync('src/lib/game-icons.json', 'utf8')))) {
    assert(credit.includes(icon + ' — ' + author))
  }
  assert(credit.includes('CC BY 3.0') && credit.includes('ISC License'))
  await appearance('light', 'ink')
  await page.emulateMedia({ colorScheme: 'dark' })
  await appearance('dark', 'ink')
  await theme('light')
  await appearance('light', 'ink')
  assert(await first('.sky img').isVisible())
  await press('#view')
  await appearance('light', 'paper')
  await theme('dark')
  await appearance('dark', 'paper')
  assert(!(await first('.sky img').isVisible()))
  await page.emulateMedia({ colorScheme: 'light' })
  await page.reload()
  await appearance('dark', 'paper')
  await press('#view')
  await appearance('dark', 'ink')
  await theme('system')
  await appearance('light', 'ink')
  await press('#appearance summary')
  await page.keyboard.press('Escape')
  assert(!(await first('#appearance').evaluate((panel) => panel.open)))
  await press('.open-search')
  await search('黄泉')
  assert((await page.locator('.results a').count()) >= 3)
  await search('o01y')
  assert.match(await first('.results a').innerText(), /雷电·忘川守·芽衣/)
  await search('n012')
  assert.match(await first('.results a').getAttribute('href'), /#54$/)
  assert(!requests.has('search/text.json'))
  await search('I0G4')
  assert.match(await first('.results a').innerText(), /骷髅指挥官之剑/)
  await page.keyboard.press('Enter')
  await first('.recipe').waitFor()
  assert.equal(await first('.entry-subtitle .rawcode').innerText(), 'I0G4')
  assert.doesNotMatch(await first('article').innerText(), /I0G4|I0PU/)
  await press('a.product')
  await page.waitForURL('**/I0PU_*/')
  assert.equal(await first('h1').textContent(), '血蚀')
  await page.keyboard.press('/')
  await press('[data-mode=full]')
  await search('体力恢复')
  assert((await page.locator('.results a').count()) >= 3)
  await page.keyboard.press('Escape')
  assert(![...requests].some((key) => /RaidenIntro|raiden-cut/.test(key)))
  await open(hero)
  await waitForCut()
  assert(!requests.has('art/raiden-cut.m4a'))
  await press('#void-cut [data-close]')
  await waitForReading()
  assert.equal(await first('.plate .entry-subtitle .rawcode').innerText(), 'O01Y')
  await press('.skills a[href="#skill-4"]')
  assert.match(await first('details:target').innerText(), /38\.24/)
  await theme('dark')
  assert(!(await stage.isVisible()))
  await page.reload()
  await waitForCut()
  const pinned = await page.evaluate(() => scrollY)
  assert(pinned > 0)
  // 模拟播放中途打开声音。这里的本地请求只提供完整的 200 响应。
  await page.waitForTimeout(700)
  await press('#void-cut [data-sound]')
  await page.waitForFunction(() => {
    const audio = document.querySelector('#void-cut audio')
    return !audio.paused && !audio.seeking && audio.readyState >= 3
  })
  assert(await stage.locator('audio').evaluate((audio) => audio.currentTime > 0.6))
  await waitForReading()
  assert.equal(await page.evaluate(() => scrollY), pinned)
  assert(await first('details:target').evaluate((el) => el.open))
  await press('#play-cut')
  await waitForCut()
  await page.keyboard.press('Escape')
  await waitForReading()
  await press('.expand')
  await first('#artwork[open]').waitFor()
  await page.keyboard.press('Escape')
  await press('#view')
  await press('article a[href*="I0Q3"]')
  assert.equal(await first('html').getAttribute('data-view'), 'paper')
  await press('article a[href*="#_7"]')
  assert.equal(await first(':target').innerText(), '王珏')
  await open('heroes')
  await first('.filter').fill('hamg')
  assert.match(await first('tbody tr:visible').innerText(), /桐人/)
  await first('.filter').fill('治疗')
  assert((await page.locator('tbody tr:visible').count()) > 0)
  await open('items/武器')
  await first('.filter').fill('命运魔枪')
  assert.equal(await page.locator('tbody tr:visible').count(), 1)
  await first('.filter-bar select').selectOption({ label: '普通' })
  assert.equal(await page.locator('tbody tr:visible').count(), 0)
  await open('vote')
  await press('[data-vote="爱弥斯"]')
  await first('[data-vote="爱弥斯"]:disabled').waitFor()
  assert.equal(vote, '爱弥斯')
  await open('')
  await press('.ranges button:last-child')
  await press('.stops:not([hidden]) a:last-child')
  await page.waitForURL('**/#floor-75')
  assert.match(await first(':target').innerText(), /骸骨猎杀者/)
  assert.equal(await first(':target + .unit-subtitle .rawcode').innerText(), 'nB75')
  await open('info/OMG')
  const pool = page.locator('[data-filter] tbody tr')
  assert.equal(await pool.count(), 57)
  assert.equal(await pool.locator('a[href*="#skill-"]').count(), 217)
  await first('.filter').fill('共享')
  assert.equal(await page.locator('[data-filter] tbody tr:visible').count(), 13)
  await first('.filter').fill('水上烟花')
  await press('[data-filter] tr:visible td:nth-child(3) a')
  assert.match(await first('details:target[open] summary').innerText(), /水上烟花/)
  await open('info/终章前的首领清单')
  const checks = page.locator('.gate-list li input')
  assert.equal(await checks.count(), 25)
  await checks.first().check()
  await page.reload()
  assert(await checks.first().isChecked())
  await press('.gate-tools label')
  assert.equal(await page.locator('.gate-list li:visible').count(), 24)
  page.once('dialog', (dialog) => dialog.accept())
  await press('.gate-tools button')
  assert.equal(await page.locator('.gate-list li:visible').count(), 25)
  await page.reload()
  assert.equal(await page.locator('.gate-list li input:checked').count(), 0)
  await press('.gate-list li a')
  assert.match(await first(':target').textContent(), /湖与海/)
  console.log(base + ' 终章清单勾选、跨刷新保存、未完成筛选、清空和攻略跳转通过')
  await open('info/楼层/隐藏与副本Boss/纯狐')
  assert.equal(await first('.entry-subtitle .rawcode').innerText(), 'nJ00')
  await open('info/楼层/51-60层')
  assert.deepEqual(await page.locator('[id="54"] + .unit-subtitle .rawcode').allTextContents(), [
    'n013',
    'n012',
    'n014',
  ])
  assert.doesNotMatch(await first('.contents').innerText(), /n013|n012|n014/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(hero)
  assert(!(await stage.isVisible()))
  assert(await first('#play-cut').isVisible())
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  })
  await press('#play-cut')
  await first('#void-cut[open] .fallback').waitFor()
  await press('#void-cut [data-close]')
  await waitForReading()
  console.log(base + ' 黄泉页首播、刷新、音效、原位恢复、重播、跳过和简化模式通过')
  for (const key of [
    '',
    hero,
    'heroes',
    'items/武器',
    'heroes/银狼',
    'info/楼层/73-75层',
    'items/副武器/I0PU_血蚀',
    'vote',
    'info/可合成物品',
    'info/终章前的首领清单',
    'info/BossRush',
    'info/OMG',
    'changelogs',
  ]) {
    await open(key)
    for (const width of [320, 360, 390, 768, 1024, 1152, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      for (const mode of ['paper', 'ink']) {
        for (const color of ['light', 'dark']) {
          const size = await page.evaluate(
            ([view, theme]) => {
              document.documentElement.dataset.view = view
              document.documentElement.dataset.theme = theme
              return document.documentElement.scrollWidth
            },
            [mode, color],
          )
          assert.equal(size, width, [key, mode, color, width, size].join(' '))
        }
      }
    }
  }
  const pages = JSON.parse(readFileSync('.wiki/wiki.json', 'utf8')).pages
  const drafts = Object.values(pages).filter((p) => p.draft)
  if (!review) assert.equal(drafts.length, 0)
  await open('')
  const latest = pages.changelogs.posts[0]
  await press('.quick a')
  if (review && drafts.length) {
    assert.match(await first('.titleline').textContent(), /本地草稿/)
  } else {
    assert.equal(await first('h1').textContent(), pages[latest].title)
    assert.doesNotMatch(await first('.titleline').textContent(), /本地草稿/)
  }
  const titles = Object.values(pages).filter((p) => p.hero)
  assert(titles.every((p) => p.skills.length > 0))
  assert.deepEqual(failures, [])
  console.log(base + ' 主题、图标、搜索、配方、技能、画廊、首领、索引筛选、模拟投票、两套布局及七档宽度通过')
  if (process.argv.includes('--offline')) {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(pathToFileURL(join('dist-offline', hero, 'index.html')).href)
    await waitForCut()
    assert(await first('.plate img').evaluate((el) => el.currentSrc.startsWith('data:image/webp')))
    await press('#void-cut [data-close]')
    await waitForReading()
    await press('[data-open-search]')
    await search('nB75')
    assert.match(await first('.results a').getAttribute('href'), /#floor-75$/)
    await search('黄泉')
    await page.keyboard.press('Escape')
    await page.goto(pathToFileURL('dist-offline/index.html').href)
    await page.setViewportSize({ width: 360, height: 800 })
    await theme('dark')
    await press('#view')
    await appearance('dark', 'paper')
    await press('.open-search')
    await search('I0G4')
    await press('.results a')
    await first('.recipe').waitFor()
    await press('.product')
    assert.equal(await first('h1').textContent(), '血蚀')
    await appearance('dark', 'paper')
    await theme('light')
    await appearance('light', 'paper')
    await press('#view')
    await page.reload()
    await appearance('light', 'ink')
    assert.equal(await first('html').getAttribute('data-preference'), 'light')
    assert.deepEqual(failures, [])
    await page.goto(pathToFileURL('dist-offline/info/终章前的首领清单/index.html').href)
    await checks.last().check()
    await page.reload()
    assert(await checks.last().isChecked())
    assert.deepEqual(failures, [])
    console.log('离线检索、跨页跳转与刷新后保留配色和布局通过')
  }
} finally {
  await browser.close()
}

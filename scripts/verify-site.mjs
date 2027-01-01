// 对生成的 HTML 实际解析，兼容服务器根目录、GitHub Pages 子目录。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { parse } from 'parse5'
import assert from 'node:assert/strict'
import { base, output } from './prepare.mjs'
const db = JSON.parse(readFileSync('.wiki/wiki.json', 'utf8'))
const files = new Set(readdirSync(output, { recursive: true }).map((k) => k.replaceAll('\\', '/')))
const read = (file) => readFileSync(join(output, file), 'utf8')
const ids = new Map()
const visibleCodes = new Map()
const links = []
const problem = []
function walk(node, file, anchors) {
  const attrs = Object.fromEntries((node.attrs || []).map((a) => [a.name, a.value]))
  if (attrs.id) {
    if (anchors.has(attrs.id)) problem.push(file + ' 重复锚点 ' + attrs.id)
    anchors.add(attrs.id)
  }
  if (attrs.class === 'rawcode') {
    const subtitle = [node.parentNode, node.parentNode.parentNode].some((el) =>
      el.attrs?.some((a) => a.name === 'class' && /\b(entry-subtitle|unit-subtitle)\b/.test(a.value)),
    )
    const code = node.childNodes[0]?.value
    if (!subtitle || !/^[A-Za-z0-9]{4}$/.test(code)) problem.push(file + ' 无效的副标题 ID ' + code)
    visibleCodes.get(file).push(code)
  }
  for (const prop of ['href', 'src', 'srcset']) {
    if (attrs[prop]) links.push([file, attrs[prop]])
  }
  for (const match of (attrs.style || '').matchAll(/url\(['"]?([^'")]+)['"]?\)/g))
    links.push([file, match[1]])
  for (const c of node.childNodes || []) walk(c, file, anchors)
}
for (const file of files) {
  if (!file.endsWith('.html')) continue
  const anchors = new Set()
  ids.set(file, anchors)
  visibleCodes.set(file, [])
  walk(parse(read(file)), file, anchors)
}
const route = (key) => (key ? key + '/index.html' : 'index.html')
for (const [key, p] of Object.entries(db.pages)) {
  const file = route(key)
  if (!ids.has(file)) problem.push('页面缺失 ' + file)
  for (const section of [...p.toc, ...p.skills])
    if (!ids.get(file)?.has(section.id)) problem.push(file + ' 标题缺失 ' + section.id)
}
const records = JSON.parse(read('search/names.json'))
const indexedCodes = new Map()
for (const [, path, , , codes] of records) {
  const [key, id] = path.split('#')
  links.push(['search/names.json', base + (key ? key + '/' : '') + (id ? '#' + id : '')])
  if (codes?.length) {
    const file = route(key)
    if (!indexedCodes.has(file)) indexedCodes.set(file, [])
    indexedCodes.get(file).push(...codes)
  }
}
for (const [file, codes] of visibleCodes) {
  const expected = indexedCodes.get(file) || []
  if (new Set(codes).size !== codes.length || codes.sort().join() !== expected.sort().join()) {
    problem.push(file + ' 副标题 ID 重复或与检索索引不一致')
  }
}
// 正文索引只含可读文本，排除了副标题和链接地址里的合法 ID。
const knownCodes = new Set([...indexedCodes.values()].flat())
for (const [key, body] of Object.entries(JSON.parse(read('search/text.json')))) {
  const words = (db.pages[key].title + ' ' + body).split(/[^A-Za-z0-9]+/)
  const repeated = words.find((word) => knownCodes.has(word))
  if (repeated) problem.push(route(key) + ' 标题或正文应使用名称，发现 ID ' + repeated)
}
let checked = 0
for (const [from, to] of links) {
  const u = new URL(to, 'https://wiki.test' + base + from)
  if (u.origin !== 'https://wiki.test') continue
  const path = decodeURIComponent(u.pathname)
  const file = path.slice(base.length) + (path.endsWith('/') ? 'index.html' : '')
  if (!path.startsWith(base) || !files.has(file)) problem.push(from + ' 无目标 ' + to)
  else if (u.hash && !ids.get(file)?.has(decodeURIComponent(u.hash.slice(1))))
    problem.push(from + ' 锚点缺失 ' + to)
  checked++
}
assert(!problem.length, problem.slice(0, 12).join('\n') + ' 共 ' + problem.length + ' 处')
assert.equal(ids.size, Object.keys(db.pages).length + 1)
const origin = process.env.WIKI_ORIGIN || 'https://crt106.github.io'
const pathBase = process.env.WIKI_ORIGIN ? base : '/sao-wiki/'
const urls = Object.keys(db.pages).map(
  (key) =>
    '<url><loc>' +
    new URL(pathBase + (key ? key + '/' : ''), origin).href.replaceAll('&', '&amp;') +
    '</loc></url>',
)
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  urls.join('') +
  '</urlset>'
writeFileSync(join(output, 'sitemap.xml'), sitemap)
writeFileSync(join(output, 'sitemap.xml.gz'), gzipSync(sitemap))
writeFileSync(join(output, '.nojekyll'), '')
console.log(
  base + ' 已验证 ' + ids.size + ' 页、' + checked + ' 个链接及资源、' + records.length + ' 个搜索入口。',
)

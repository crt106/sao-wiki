import { readFileSync } from 'node:fs'
import atlas from '../../art/atlas.json'
export type Page = {
  slug: string
  src: string
  title: string
  id: string
  html: string
  version?: string
  git?: { updated: string; authors: string[] }
  hero?: {
    theme: string
    banner: string
    name: string
    alias: string
    attribute: string
    role: string
    intro: string
  }
  code?: string
  unitId?: string
  category?: string
  quality?: string
  toc: { id: string; title: string }[]
  skills: { id: string; title: string; key: string; info: string }[]
  related: string[]
  posts?: string[]
  groups?: string[]
  pagination?: string[]
  by?: string[]
  categories?: string[]
  date?: string
  draft?: boolean
  excerpt?: string
}
export type Recipe = { label: string; id: string; note: string; parts: { code: string; count: number }[] }
export const {
  pages,
  floors,
  recipes,
}: {
  pages: Record<string, Page>
  floors: Record<number, { slug: string; id: string; title: string }>
  recipes: Record<string, Recipe[]>
} = JSON.parse(readFileSync('.wiki/wiki.json', 'utf8'))
export const version = '2.62 终章'
export const repo = 'https://github.com/crt106/sao-wiki'
export const base = import.meta.env.BASE_URL
export function url(key = '') {
  const [slug, id] = key.split('#')
  return base + (slug ? slug + '/' : '') + (id ? '#' + id : '')
}
export const floorLink = (n: number) => url(floors[n].slug + '#' + floors[n].id)
export const sections = { forge: 'info/可合成物品', floors: 'info/楼层', secret: 'info/楼层/隐藏与副本Boss', gates: 'info/终章前的首领清单' }
export const nav = [
  ['', '首页'],
  ['heroes', '英雄图鉴'],
  ['items', '物品图鉴'],
  [sections.floors, '楼层攻略'],
  [sections.forge, '合成'],
  ['info', '指南'],
  ['vote', '投票'],
  ['changelogs', '更新'],
]
export const items: Record<string, Page> = Object.fromEntries(
  Object.values(pages)
    .filter((p) => p.code)
    .map((p) => [p.code, p]),
)
export const heroes = Object.values(pages).filter((p) => p.hero)
export const covers = heroes
  .filter((p) => p.hero?.banner)
  .sort(
    (a, b) =>
      ['raiden', 'remilia', 'amis'].indexOf(a.hero!.theme) -
      ['raiden', 'remilia', 'amis'].indexOf(b.hero!.theme),
  )
export const cover = (p: Page, small = false) =>
  base + 'art/' + p.hero!.banner + (small ? '.small' : '') + '.webp'
export const categories = [
  '武器',
  '副武器',
  '装甲',
  '头部道具',
  '装备道具',
  '不归类',
  '素材',
  '消耗物品',
  '特殊',
]
export const uses = new Map<string, string[]>()
for (const [id, options] of Object.entries(recipes)) {
  for (const opt of options)
    for (const { code } of opt.parts) {
      const prev = uses.get(code) || []
      if (!prev.includes(id)) uses.set(code, [...prev, id])
    }
}
export function sprite(p: Page) {
  const id = p.code ?? p.slug.split('/').at(-1)!
  const entry = atlas[id as keyof typeof atlas]
  if (!entry) return ''
  const [file, x, y] = entry
  return (
    'background-image:url("' +
    base +
    'art/' +
    file +
    '.webp");background-position:' +
    (Number(x) * 100) / 9 +
    '% ' +
    (Number(y) * 100) / 9 +
    '%'
  )
}

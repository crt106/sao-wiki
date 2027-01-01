import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { icons } from '@iconify-json/game-icons'
import credits from '../src/lib/game-icons.json' with { type: 'json' }

export const base = process.env.WIKI_PAGES === '1' ? '/sao-wiki/' : '/'
// 草稿预览使用独立目录。Pages 和常规离线包只使用正式内容。
export const review = base === '/' && process.env.WIKI_PREVIEW_DRAFTS === '1'
export const output = review ? './dev/tmp/wiki-preview' : base === '/' ? './dist' : './dist-pages'
const root = '.wiki/public'
const localPython = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'

async function webp(src, dest, width) {
  if (existsSync(dest) && (await stat(dest)).mtimeMs >= (await stat(src)).mtimeMs) return
  await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality: 85 }).toFile(dest)
}

// 署名与站点一起发布，离线包和子目录版也可查看。站徽使用和页眉同一把翼剑。
async function prepareIcons() {
  const lines = [
    '刀剑物语 Wiki · 界面图标',
    '',
    'Game-icons.net · CC BY 3.0',
    'https://creativecommons.org/licenses/by/3.0/',
    '通过 Iconify 的 Game Icons 图标集获取，使用时调整了颜色、大小和透明度。',
    '',
  ]
  for (const [slug, author] of Object.entries(credits)) {
    if (!icons.icons[slug]) throw Error('图标不存在 ' + slug)
    const path = author.toLowerCase().replaceAll(' ', '-')
    lines.push(slug + ' — ' + author, 'https://game-icons.net/1x1/' + path + '/' + slug + '.html')
  }
  lines.push('', 'Lucide · https://lucide.dev/', await readFile('node_modules/@lucide/astro/LICENSE', 'utf8'))
  await writeFile(root + '/art/icons.txt', '\ufeff' + lines.join('\n'))
  const sword = icons.icons['winged-sword'].body
  await writeFile(
    root + '/art/crest.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" color="#bd883f"><title>Winged Sword · Lorc · game-icons.net · CC BY 3.0</title>${sword}</svg>`,
  )
}

export async function prepare() {
  await mkdir(root + '/art', { recursive: true })
  execFileSync(
    process.env.PYTHON || (existsSync(localPython) ? localPython : 'python'),
    ['scripts/wiki.py', base, ...(review ? ['--drafts'] : [])],
    { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } },
  )
  await cp('docs/assets', root + '/assets', {
    recursive: true,
    filter: async (src, dest) =>
      !existsSync(dest) ||
      (await stat(src)).isDirectory() ||
      (await stat(src)).mtimeMs > (await stat(dest)).mtimeMs,
  })
  for (const name of [
    'javascripts/hero-vote.js',
    'javascripts/hero-vote-data.js',
    'stylesheets/hero-vote.css',
  ]) {
    await cp('docs/' + name, root + '/' + name)
  }
  for (const name of await readdir('art')) {
    if (/\.(webp|woff2|txt|svg|m4a)$/.test(name)) await cp('art/' + name, root + '/art/' + name)
  }
  await prepareIcons()
  // 配方与详情按需取单个图标。大表仍然共享图集。
  const atlas = JSON.parse(await readFile('art/atlas.json', 'utf8'))
  await mkdir(root + '/art/items', { recursive: true })
  const sources = new Map()
  const updated = (await stat('art/atlas.json')).mtimeMs
  for (const [id, [sheet, x, y]] of Object.entries(atlas)) {
    if (!sheet.startsWith('items')) continue
    const dest = root + '/art/items/' + id + '.webp'
    if (!sources.has(sheet)) {
      const file = 'art/' + sheet + '.webp'
      sources.set(sheet, { file, stamp: Math.max(updated, (await stat(file)).mtimeMs) })
    }
    const src = sources.get(sheet)
    if (existsSync(dest) && (await stat(dest)).mtimeMs >= src.stamp) continue
    if (!src.pixels) src.pixels = await sharp(src.file).ensureAlpha().raw().toBuffer()
    await sharp(src.pixels, { raw: { width: 640, height: 640, channels: 4 } })
      .extract({ left: x * 64, top: y * 64, width: 64, height: 64 })
      .webp({ lossless: true })
      .toFile(dest)
  }
  await webp('art/sky.webp', root + '/art/mobile.webp', 1000)
  for (const file of await readdir('docs/assets/banner')) {
    const src = 'docs/assets/banner/' + file,
      dest = root + '/art/' + file
    await webp(src, dest + '.webp', 1560)
    await webp(src, dest + '.small.webp', 680)
  }
  for (const file of await readdir('docs/assets/info', { recursive: true })) {
    if (!/\.(png|jpe?g)$/i.test(file)) continue
    await webp('docs/assets/info/' + file, root + '/assets/info/' + file + '.webp', 1200)
  }
}

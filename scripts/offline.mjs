// 将正式构建转换成可以直接在本地 file:// 下翻阅的版本。
import { cpSync, existsSync, realpathSync, rmSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, serialize } from 'parse5'
import { output, base, review } from './prepare.mjs'

const project = realpathSync(fileURLToPath(new URL('../', import.meta.url)))
const out = join(project, 'dist-offline')
if (review) throw Error('请关闭草稿预览再导出离线站')
if (base !== '/') throw Error('离线导出请使用根目录构建')
if (project !== realpathSync('.') || !existsSync(join(output, 'index.html')))
  throw Error('请先在项目根目录构建')
if (existsSync(out)) {
  if (realpathSync(out) !== out) throw Error('离线产物目录不应是链接')
  // 不把上次发布的脚本和后来转为草稿的页面留在离线包中。
  rmSync(out, { recursive: true })
}
cpSync(output, out, { recursive: true })
const modules = new Set()
for (const file of readdirSync(output, { recursive: true })) {
  if (!file.endsWith('.html')) continue
  const depth = relative(dirname(file), '.').replaceAll('\\', '/') || '.'
  const prefix = depth + '/'
  const html = readFileSync(join(output, file), 'utf8')
  const document = parse(html)
  const capturePage = html.includes('id="void-cut"')
  function visit(node) {
    if (node.attrs) {
      const src = node.attrs.find((a) => a.name === 'src')?.value
      if (
        (node.tagName === 'script' && src?.startsWith('https://')) ||
        (node.tagName === 'link' && node.attrs.some((a) => a.name === 'as' && a.value === 'font'))
      ) {
        node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node), 1)
        return
      }
      for (const attr of node.attrs) {
        const v = attr.value
        if (attr.name === 'data-base') attr.value = prefix
        if (attr.name === 'type' && v === 'module') {
          // file:// 不能直接加载 ES 模块。保留每个入口的独立作用域，防止压缩后的变量互相覆盖。
          if (!src) throw Error('离线包需要单文件脚本')
          if (!modules.has(src)) {
            const code = readFileSync(join(output, src.slice(1)), 'utf8')
            if (/\b(?:import|export)\s*[{('"]/.test(code)) throw Error('离线包需要单文件脚本')
            writeFileSync(join(out, src.slice(1)), `(() => { "use strict";\n${code}\n})();\n`)
            modules.add(src)
          }
          attr.name = 'defer'
          attr.value = ''
        }
        // file:// 下画布不会绘制外部图片。只内嵌演出页的两档横幅，原图仍按需打开。
        if (capturePage && node.parentNode?.tagName === 'picture' && ['src', 'srcset'].includes(attr.name)) {
          const webp = readFileSync(join(output, decodeURIComponent(v.slice(1))))
          attr.value = 'data:image/webp;base64,' + webp.toString('base64')
        } else if (['href', 'src', 'srcset'].includes(attr.name) && v.startsWith('/')) {
          attr.value = prefix + v.slice(1).replace(/\/(?=#|$)/, '/index.html')
          if (v === '/') attr.value = prefix + 'index.html'
        }
        if (attr.name === 'style') attr.value = localStyle(v)
      }
    }
    if (node.parentNode?.tagName === 'style') node.value = localStyle(node.value)
    for (const child of [...(node.childNodes || [])]) visit(child)
  }
  function localStyle(v) {
    return v.replace(/url\((['"]?)\//g, (_, quote) => 'url(' + quote + prefix)
  }
  visit(document)
  writeFileSync(join(out, file), serialize(document))
}
for (const k of ['names', 'text']) {
  const file = join(out, 'search', k)
  writeFileSync(file + '.js', 'window.dao_' + k + '=' + readFileSync(file + '.json', 'utf8'))
}
console.log('离线站已生成 ' + out + '/index.html')

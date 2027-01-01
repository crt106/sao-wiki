// 可选。地图资源不纳入 Wiki 仓库，提交打包好的图集即可。
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

if (!process.argv[2]) throw Error('请提供 w3x2lni 地图目录')
const [heroes, items] = JSON.parse(
  execFileSync(process.env.PYTHON || 'python', ['scripts/map-icons.py', process.argv[2]], { maxBuffer: 32e6 }),
)
const atlas = {}
for (const [group, data] of Object.entries({ heroes, items })) {
  const keys = Object.keys(data)
  console.log(group, keys.length)
  if (!keys.length) throw Error('没有可用图标')
  for (let i = 0; i < keys.length; i += 100) {
    const name = group + Math.floor(i / 100)
    const layers = []
    for (const [n, key] of keys.slice(i, i + 100).entries()) {
      const [width, height, rgba] = data[key]
      const input = await sharp(Buffer.from(rgba, 'base64'), { raw: { width, height, channels: 4 } })
        .resize(64, 64)
        .png()
        .toBuffer()
      const x = n % 10,
        y = Math.floor(n / 10)
      layers.push({ input, left: x * 64, top: y * 64 })
      atlas[key] = [name, x, y]
    }
    await sharp({ create: { width: 640, height: 640, channels: 4, background: '#0000' } })
      .composite(layers)
      .webp({ quality: 91 })
      .toFile('art/' + name + '.webp')
  }
}
await writeFile('art/atlas.json', JSON.stringify(atlas, null, 0) + '\n')

import { defineConfig } from 'astro/config'
import { prepare, base, output } from './scripts/prepare.mjs'
import { resolve, sep } from 'node:path'

export default defineConfig({
  base,
  outDir: output,
  publicDir: './.wiki/public',
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never', assets: 'static' },
  devToolbar: { enabled: false },
  integrations: [
    {
      name: 'wiki-sources',
      hooks: {
        'astro:config:setup': async ({ command }) => {
          if (command === 'build' || command === 'dev') await prepare()
        },
        'astro:server:setup': ({ server }) => {
          const docs = resolve('docs')
          server.watcher.add(docs)
          let timer,
            pending = Promise.resolve()
          server.watcher.on('all', (_, file) => {
            if (!resolve(file).startsWith(docs + sep)) return
            clearTimeout(timer)
            timer = setTimeout(() => {
              pending = pending
                .then(async () => {
                  await prepare()
                  server.moduleGraph.invalidateAll()
                  server.ws.send({ type: 'full-reload' })
                })
                .catch(console.error)
            }, 180)
          })
        },
      },
    },
  ],
})

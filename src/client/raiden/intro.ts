import { capture } from './capture'
import { createRenderer } from './renderer'

const duration = 6.3
const stage = document.querySelector<HTMLDialogElement>('#void-cut')!
const scene = stage.querySelector<HTMLElement>('.scene')!
const replay = document.querySelector<HTMLButtonElement>('#play-cut')!
const sound = stage.querySelector<HTMLButtonElement>('[data-sound]')!
const audio = stage.querySelector('audio')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let preference: boolean | undefined
let started = 0
let frame = 0
let run: AbortController | undefined
let played = false
let clip: Promise<void> | undefined

// 这段音效很短。按需下载到本地再定位，即使静态主机不支持 Range 也能中途开启。
async function loadClip() {
  const response = await fetch(audio.src)
  if (!response.ok) throw Error('演出音效加载失败')
  audio.src = URL.createObjectURL(await response.blob())
}

async function setSound(enabled: boolean) {
  sound.classList.toggle('enabled', enabled)
  sound.ariaLabel = sound.title = enabled ? '关闭音效' : '开启音效'
  if (!enabled) {
    audio.pause()
    return
  }
  if (!started) return
  const signal = run!.signal
  try {
    if (location.protocol !== 'file:') {
      clip ??= loadClip().catch((error) => {
        clip = undefined
        throw error
      })
      await clip
    }
    if (signal.aborted || !sound.classList.contains('enabled')) return
    audio.currentTime = (performance.now() - started) / 1000
    await audio.play()
    if (signal.aborted || audio.paused) return
    // 只在首次出声时补偿解码延迟，避免 seeking 和 playing 互相触发。
    const elapsed = (performance.now() - started) / 1000
    if (Math.abs(audio.currentTime - elapsed) > 0.06 && elapsed < duration) audio.currentTime = elapsed
  } catch {
    if (!signal.aborted) setSound(false)
  }
}
sound.onclick = () => {
  preference = !sound.classList.contains('enabled')
  setSound(preference)
}

function finish() {
  if (!run) return
  cancelAnimationFrame(frame)
  started = 0
  audio.pause()
  run.abort()
  run = undefined
  scene.replaceChildren()
  scene.classList.remove('fallback')
  if (stage.open) stage.close()
}
stage.addEventListener('close', () => {
  if (!stage.open) finish()
})
window.addEventListener('pagehide', finish)
window.addEventListener('hashchange', finish)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) finish()
})
motion.addEventListener('change', () => {
  if (motion.matches) finish()
})

async function prepare(signal: AbortSignal) {
  const canvas = document.createElement('canvas')
  const w = document.documentElement.clientWidth,
    h = innerHeight
  const budget = matchMedia('(pointer:coarse)').matches ? 800000 : 2100000
  const scale = Math.min(devicePixelRatio, 1920 / w, 2160 / h, Math.sqrt(budget / (w * h)))
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
  if (!gl) return
  const release = gl.getExtension('WEBGL_lose_context')
  signal.addEventListener('abort', () => release?.loseContext(), { once: true })
  canvas.addEventListener('webglcontextlost', finish, { signal })
  const renderer = await createRenderer(gl, signal)
  const source = await capture(canvas.width, canvas.height, signal)
  signal.throwIfAborted()
  renderer.putSource(source)
  scene.append(canvas)
  renderer.paint(0)
  return renderer.paint
}

async function play(auto: boolean) {
  if (run || document.querySelector('dialog[open]')) return
  played = true
  run = new AbortController()
  const { signal } = run
  stage.showModal()
  stage.focus({ preventScroll: true })
  replay.querySelector('span')!.textContent = '重播演出'
  setSound(preference ?? !auto)
  let paint: ((t: number) => void) | undefined
  try {
    paint = await prepare(signal)
  } catch (error) {
    if (signal.aborted) return
    console.warn('黄泉演出切换至简化模式', error)
  }
  if (signal.aborted) return
  if (!paint) {
    scene.replaceChildren()
    scene.classList.add('fallback')
  }
  started = performance.now()
  setSound(sound.classList.contains('enabled'))
  let last = -1,
    previous = started
  function tick() {
    if (signal.aborted || !stage.open) return
    const now = performance.now()
    // 以音频实际播放位置校准出刀时间。逐帧消化启动偏差，静音或缓冲时画面继续前进。
    if (paint && !audio.paused && !audio.seeking && audio.readyState >= 3) {
      const drift = now - started - audio.currentTime * 1000
      const correction = (now - previous) * 0.25
      if (Math.abs(drift) < 250) started += Math.max(-correction, Math.min(correction, drift))
    }
    previous = now
    const t = (now - started) / 1000
    if (t >= duration) {
      finish()
      return
    }
    const index = Math.round(t * 60)
    if (paint && index !== last) {
      paint(t)
      last = index
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

// Astro 输出普通多页站点。只在新文档首度可见时安排一次，不把播放状态写入存储。
replay.hidden = false
replay.onclick = () => play(false)
function enter() {
  if (document.hidden) {
    document.addEventListener('visibilitychange', enter, { once: true })
  } else if (!played && !motion.matches) {
    play(true)
  }
}
if (document.readyState === 'complete') enter()
else window.addEventListener('load', enter, { once: true })

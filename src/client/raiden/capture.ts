// 只把当前视口交给着色器，不移动原文，也不触发浏览器的屏幕录制。
type PaintCanvas = HTMLCanvasElement & { requestPaint?: () => void }
type PaintContext = CanvasRenderingContext2D & {
  drawElementImage?: (element: HTMLElement, x: number, y: number, w: number, h: number) => void
}
const sections = () => [
  ...document.querySelectorAll<HTMLElement>('body > header, body > main, body > footer'),
]

export async function capture(width: number, height: number, signal: AbortSignal) {
  const canvas: PaintCanvas = document.createElement('canvas')
  canvas.setAttribute('content', 'drawable')
  canvas.width = width
  canvas.height = height
  const ctx: PaintContext = canvas.getContext('2d', { alpha: false })!
  const vw = document.documentElement.clientWidth,
    vh = window.innerHeight
  if (ctx.drawElementImage && canvas.requestPaint) {
    const mirror = document.createElement('div')
    mirror.setAttribute('drawable', '')
    mirror.inert = true
    mirror.style.cssText = 'width:100%;height:100%;overflow:hidden;background:var(--bg)'
    canvas.style.cssText = `position:fixed;inset:0;width:${vw}px;height:${vh}px;pointer-events:none;z-index:-1`
    canvas.setAttribute('aria-hidden', 'true')
    for (const el of sections()) mirror.append(el.cloneNode(true))
    canvas.append(mirror)
    document.body.append(canvas)
    try {
      mirror.scrollTop = window.scrollY
      // 避免侧栏内独立滚动和窄屏横向目录在出刀时跳回开头。
      for (const el of ['.side', '.contents', '.crumb']) {
        const clone = mirror.querySelector(el),
          original = document.querySelector(el)
        if (clone && original) clone.scrollTo(original.scrollLeft, original.scrollTop)
      }
      for (const anim of mirror.getAnimations({ subtree: true })) anim.finish()
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(Error('绘制视口超时')), 450)
        canvas.addEventListener(
          'paint',
          () => {
            clearTimeout(timer)
            try {
              ctx.drawElementImage!(mirror, 0, 0, width, height)
              // 文件协议下部分浏览器不允许把本地图片继续上传到 WebGL。
              ctx.getImageData(0, 0, 1, 1)
              resolve()
            } catch (error) {
              reject(error)
            }
          },
          { once: true },
        )
        canvas.requestPaint!()
      })
      return canvas
    } catch {
      canvas.width = width
    } finally {
      canvas.remove()
      mirror.remove()
    }
  }
  signal.throwIfAborted()
  // 未提供 HTML-in-Canvas 时，用浏览器排好的位置近似重画文字和版面。
  ctx.scale(width / vw, height / vh)
  ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor
  ctx.fillRect(0, 0, vw, vh)
  const range = document.createRange()
  function draw(node: Node) {
    if (node instanceof Text) {
      if (!node.data.trim()) return
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      if (!rect.height || rect.bottom < 0 || rect.top > vh) return
      const st = getComputedStyle(node.parentElement!)
      ctx.font = st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily
      ctx.fillStyle = st.color
      ctx.textBaseline = 'middle'
      for (let i = 0; i < node.length; i++) {
        if (/\s/.test(node.data[i])) continue
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const b = range.getBoundingClientRect()
        ctx.fillText(node.data[i], b.x, b.y + b.height * 0.53)
      }
    } else if (node instanceof HTMLElement) {
      const b = node.getBoundingClientRect()
      if (!b.width || !b.height || b.bottom < 0 || b.top > vh) return
      const st = getComputedStyle(node)
      ctx.fillStyle = st.backgroundColor
      ctx.fillRect(b.x, b.y, b.width, b.height)
      if (parseFloat(st.borderBottomWidth)) {
        ctx.fillStyle = st.borderBottomColor
        ctx.fillRect(b.x, b.bottom - 1, b.width, 1)
      }
      if (
        node instanceof HTMLImageElement &&
        node.naturalWidth &&
        (node.currentSrc.startsWith('data:image/') ||
          (location.protocol !== 'file:' && new URL(node.currentSrc).origin === location.origin))
      ) {
        const scale = Math.max(b.width / node.naturalWidth, b.height / node.naturalHeight)
        const w = b.width / scale,
          h = b.height / scale
        ctx.drawImage(
          node,
          (node.naturalWidth - w) * 0.5,
          (node.naturalHeight - h) * 0.43,
          w,
          h,
          b.x,
          b.y,
          b.width,
          b.height,
        )
        const light = document.documentElement.dataset.theme === 'light'
        const shade = ctx.createLinearGradient(b.x, b.y, b.right, b.y)
        shade.addColorStop(0, light ? '#f3eff8' : '#0b1422')
        shade.addColorStop(0.75, 'transparent')
        ctx.fillStyle = shade
        ctx.fillRect(b.x, b.y, b.width, b.height)
      }
      if (node instanceof HTMLDetailsElement && !node.open) {
        const summary = node.querySelector('summary')
        if (summary) draw(summary)
      } else {
        for (const child of node.childNodes) draw(child)
      }
    }
  }
  // 页眉固定在正文之上，最后绘制。
  const [header, main, footer] = sections()
  draw(main)
  draw(footer)
  draw(header)
  return canvas
}

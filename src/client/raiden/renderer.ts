import fragMain from './scene.glsl?raw'
import { vsFull, blurFS, finishFS, sparksVS, sparksFS, plantsVS, plantsFS, petalVS, petalFS } from './shaders'
import { makeField } from './meadow'

type Program = { p: WebGLProgram; loc: Record<string, WebGLUniformLocation | null> }
type Target = { t: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }

// 每次演出只使用一个上下文，结束后连同视口纹理一起释放。
export async function createRenderer(gl: WebGL2RenderingContext, signal: AbortSignal) {
  const W = gl.drawingBufferWidth,
    H = gl.drawingBufferHeight
  const light = document.documentElement.dataset.theme === 'light'
  const pi = Math.PI
  let seed = 987831
  function rnd() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const programs: Program[] = []
  function program(vs: string, fs: string): Program {
    const p = gl.createProgram()
    for (const [type, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const h = gl.createShader(type)
      if (!h) throw Error('无法创建演出着色器')
      gl.shaderSource(h, s)
      gl.compileShader(h)
      gl.attachShader(p, h)
      gl.deleteShader(h)
    }
    gl.linkProgram(p)
    const pr = { p, loc: {} }
    programs.push(pr)
    return pr
  }
  function bindings({ p, loc }: Program) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl
        .getAttachedShaders(p)
        ?.map((h) => gl.getShaderInfoLog(h))
        .join(' ')
      console.error(gl.getProgramInfoLog(p), log)
      throw Error('演出着色器编译失败')
    }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const k = gl.getActiveUniform(p, i)!.name
      loc[k] = gl.getUniformLocation(p, k)
    }
  }
  function texture(filter: number = gl.LINEAR, wrap: number = gl.CLAMP_TO_EDGE) {
    const t = gl.createTexture(),
      T = gl.TEXTURE_2D
    gl.bindTexture(T, t)
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap)
    return t
  }
  function target(w: number, h: number): Target {
    const t = texture(),
      fb = gl.createFramebuffer(),
      hdr = gl.getExtension('EXT_color_buffer_float')
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      hdr ? gl.RGBA16F : gl.RGBA8,
      w,
      h,
      0,
      gl.RGBA,
      hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('颜色缓冲不可用')
    return { t, fb, w, h }
  }
  function multisample() {
    if (
      Math.min(W, H) < 620 ||
      W < H ||
      matchMedia('(pointer:coarse)').matches ||
      !gl.getExtension('EXT_color_buffer_float')
    )
      return
    const list: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
    const samples = [4, 2].find((q) => list.includes(q))
    if (!samples) return
    const fb = gl.createFramebuffer(),
      color = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, color)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, W, H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return fb
    else {
      gl.deleteFramebuffer(fb)
      gl.deleteRenderbuffer(color)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  function pass(pr: Program, to: Target | null, t: number, tex: Record<string, WebGLTexture> = {}) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to === mask && ms ? ms : to?.fb || null)
    gl.viewport(0, 0, to?.w || W, to?.h || H)
    gl.useProgram(pr.p)
    if (pr.loc.res) gl.uniform2f(pr.loc.res, W, H)
    if (pr.loc.t) gl.uniform1f(pr.loc.t, t)
    if (pr.loc.light) gl.uniform1f(pr.loc.light, light ? 1 : 0)
    let i = 0
    for (const [key, im] of Object.entries(tex)) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, im)
      gl.uniform1i(pr.loc[key], i++)
    }
  }
  function noiseMap() {
    const a = new Uint8Array(512 * 512 * 4)
    for (let i = 0; i < a.length; i++) a[i] = rnd() * 256
    const t = texture(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, a)
    gl.generateMipmap(gl.TEXTURE_2D)
    return t
  }
  // 以史瓦西半径为单位，按入射参数和轨道角对光线轨迹作一次积分。
  // 片元再求光线与盘面的第一、第二和第三个交点。将查表分辨率集中到临界光环。
  function lightPaths() {
    const w = 1536,
      h = 640,
      a = new Float32Array(w * h),
      dt = (3 * pi) / (h - 1)
    for (let i = 0; i < w; i++) {
      const k = (3 * i) / (w - 1) - 1
      const b = 2.598076211 * (1 + Math.sign(k) * k * k * k)
      let u = 0,
        v = 1 / Math.max(0.00001, b)
      for (let j = 0; j < h; j++) {
        a[j * w + i] = u
        v += 0.5 * dt * (1.5 * u * u - u)
        u += dt * v
        if (u < 0) break
        if (u >= 1) {
          for (let k = j + 1; k < h; k++) a[k * w + i] = 1
          break
        }
        v += 0.5 * dt * (1.5 * u * u - u)
      }
    }
    const t = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, a)
    return t
  }

  const ext = gl.getExtension('KHR_parallel_shader_compile')
  const scene = program(vsFull, fragMain)
  const bloom = program(vsFull, blurFS)
  const composite = program(vsFull, finishFS)
  const particle = program(sparksVS, sparksFS),
    flowers = program(petalVS, petalFS),
    brush = program(plantsVS, plantsFS)
  gl.flush()
  const curve = lightPaths(),
    grains = noiseMap()
  const src = texture(gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT)
  if (ext) {
    while (programs.some(({ p }) => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) {
      if (gl.isContextLost()) throw Error('图形上下文已中断')
      signal.throwIfAborted()
      await new Promise(requestAnimationFrame)
    }
  }

  signal.throwIfAborted()
  programs.forEach(bindings)
  const ms = multisample()
  const mask = target(W, H),
    buffer1 = target(Math.ceil(W / 4), Math.ceil(H / 4)),
    buffer2 = target(buffer1.w, buffer1.h)
  const meadow = gl.createVertexArray(),
    mesh = gl.createBuffer()
  const field = makeField(W / H)
  gl.bindVertexArray(meadow)
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh)
  gl.bufferData(gl.ARRAY_BUFFER, field, gl.STATIC_DRAW)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16)
  gl.enableVertexAttribArray(1)
  gl.bindVertexArray(null)
  const nVerts = field.length / 7

  function putSource(c: HTMLCanvasElement) {
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, src)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  function detail(t: number) {
    if (t < 0.55 || t > 6.29) return
    if (t > 3.34) {
      gl.bindVertexArray(meadow)
      pass(brush, mask, t)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, nVerts)
      gl.bindVertexArray(null)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      pass(flowers, mask, t)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 54, 320)
    }
    if (t < 4.42) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      pass(particle, mask, t)
      gl.uniform1i(particle.loc.kind, t < 3.03 ? 0 : 1)
      if (t < 3.03) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, 1670)
      else gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 976)
    }
    gl.disable(gl.BLEND)
  }

  function paint(t: number) {
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
    pass(scene, mask, t, { webpage: src, noiseTex: grains, pathTex: curve })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    detail(t)
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
    if (ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mask.fb)
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
    pass(bloom, buffer1, t, { im: mask.t })
    gl.uniform1f(bloom.loc.pre, 1)
    gl.uniform2f(bloom.loc.stepUV, 1.21 / buffer1.w, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    pass(bloom, buffer2, t, { im: buffer1.t })
    gl.uniform1f(bloom.loc.pre, 0)
    gl.uniform2f(bloom.loc.stepUV, 0, 1 / buffer1.h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    pass(composite, null, t, { scene: mask.t, soft: buffer2.t, webpage: src })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return { putSource, paint }
}

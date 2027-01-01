// 每条花茎、花瓣和花丝都是一条三角带，相邻段共享两个顶点。
// 顶点属性依次为屏幕坐标、景深、受风权重和 RGB。
export function makeField(asp: number) {
  const pi = Math.PI,
    TAU = pi * 2
  let seed = 96358
  function rnd() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const poly: number[] = []
  const scale = Math.min(1, asp * 1.16)
  function shoot(x: number, y: number, size: number, d: number, alpha: number) {
    const red = (a: number, g = 1) => [
      alpha * a,
      alpha * a * g * 0.025 + 0.002,
      alpha * a * g * 0.057 + 0.009,
    ]
    function ribbon(count: number, coord: (u: number) => [number, number, number, number[]]) {
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          [cx, cy, width, ink] = coord(u)
        const v = coord(u + 0.002),
          ang = Math.atan2(v[1] - cy, v[0] - cx)
        const wx = -Math.sin(ang) * width,
          wy = Math.cos(ang) * width
        const wind = (cy + 0.55) * d
        // 重复前一条的尾点和这一条的首点，连接处退化为零面积三角形。
        if (i === 0 && poly.length) poly.push(...poly.slice(-7), cx + wx, cy + wy, d, wind, ...ink)
        poly.push(cx + wx, cy + wy, d, wind, ...ink, cx - wx, cy - wy, d, wind, ...ink)
      }
    }
    function curve(p0: number, p1: number, p2: number, p3: number, u: number) {
      const v = 1 - u
      return p0 * v * v * v + 3 * p1 * v * v * u + 3 * p2 * v * u * u + p3 * u * u * u
    }
    const dx = (rnd() - 0.5) * 0.145
    ribbon(12, (u) => [
      x + (1 - u) * dx + Math.sin(u * 3.14) * 0.021,
      -0.57 + (y + 0.57) * u,
      size * (0.042 - 0.016 * u),
      red(0.024 + u * 0.08),
    ])
    for (let i = 0; i < 4; i++) {
      const x1 = x + (rnd() - 0.5) * 0.19,
        ds = (rnd() - 0.5) * 0.22,
        h = y - 0.11 - rnd() * 0.11
      ribbon(7, (u) => [
        x1 + u * u * ds,
        -0.56 + u * (h + 0.56),
        size * 0.079 * (1 - u),
        red(0.017 + u * 0.05),
      ])
    }
    for (let j = 0; j < 6; j++) {
      const phi = pi * (j / 5) + 0.28 * Math.sin(5 * x + j)
      const px = x + Math.cos(phi) * size * 0.48,
        py = y + size * (0.07 + Math.sin(phi) * 0.3) + size * (j % 2) * 0.1
      ribbon(6, (u) => [x + (px - x) * u, y + (py - y) * u, size * 0.021, red(0.42)])
      for (let k = 0; k < 6; k++) {
        const w = 0.53 + rnd() * 0.36,
          q = (TAU * k) / 6 + phi * 0.45
        const l = Math.cos(q) * w * size,
          h = Math.sin(q) * size * 0.28
        const brightness = 0.26 + 0.7 * rnd()
        ribbon(16, (u) => {
          const r = curve(0, 0.71, 1.21, 0.84, u)
          const wave = 0.027 * Math.sin(16 * u + q)
          return [
            px + r * l + u * size * wave,
            py + h * r + size * (curve(0.0, 0.63, -0.22, -0.21, u) + 0.096 * Math.sin(u * pi * 2.28)),
            size *
              (0.009 + 0.046 * Math.pow(Math.max(0, Math.sin(pi * u)), 0.66)) *
              (0.71 + 0.31 * Math.cos(18 * u)),
            red(brightness * (1.09 - u * 0.46 + 0.18 * Math.sin(u * 10))),
          ]
        })
        const range = size * (0.8 + rnd() * 0.34) * Math.cos(q)
        const length = size * (0.64 + 0.71 * rnd())
        const pos = (u: number): [number, number] => [
          px + range * Math.sin(1.9 * u),
          py + length * (u * 0.81 + 0.4 * u * u) + h * 0.5 * u,
        ]
        ribbon(13, (u) => [...pos(u), Math.max(0.00054, size * 0.007), red(0.66 + u * 0.55, 2)])
        const [tx, ty] = pos(1)
        ribbon(3, (u) => [tx + size * 0.056 * u, ty + size * 0.015 * u, size * 0.016, red(1.13, 5)])
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const f = 0.16 + 0.37 * rnd(),
        sc = 0.011 + rnd() * 0.017
      shoot(s * asp * f, -0.486 + f * 0.29 + rnd() * 0.098, sc * scale, 0.64, 0.22 + rnd() * 0.4)
    }
  }
  for (const [x, y, k, bright] of [
    [-0.47, -0.088, 0.098, 0.52],
    [-0.414, -0.24, 0.082, 0.82],
    [-0.343, -0.134, 0.083, 0.98],
    [-0.295, -0.285, 0.048, 0.69],
    [0.457, -0.173, 0.093, 1],
    [0.392, -0.24, 0.055, 0.56],
    [0.314, -0.328, 0.044, 0.64],
  ]) {
    shoot(asp * x, y - (1 - scale) * 0.17, k * scale, 1.35, bright)
  }
  return new Float32Array(poly)
}

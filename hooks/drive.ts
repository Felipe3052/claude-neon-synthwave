// The drive while Claude works, played on the GPU in one pass over a still picture of the
// scene: grid rows, centre dashes, rolling tires, light climbing the conduits, a breathing
// underglow. Everything else stays in the Svg, so nothing is painted again.
// Scene units are those of scene/backdrop.svg (1920 by 1080, y down, pinned to the right).
import { abs, clamp, cos, fract, length, max, min, mix, picture, shader, sin, size, time, vec2, vec3, vec4 } from 'claude-code/shader'

const SPEED = 2.1 // how fast the road comes, in depths of the screen's lower edge a second
const ROW = 0.8 // depth between two rows: 2.6 pass a second, under the flash limit of 3
const DASH = 1.6
const SHUTTER = 0.1 / 60 // the time a line is smeared over: longer looks out of focus


const drive = picture(p => {
  const s = max(size.x / 1920, size.y / 1080)
  const X = 1920 - (size.x - p.point.x) / s
  const Y = 540 + (size.y / 2 - p.point.y) / s
  const d = Y - 472
  if (d < 2) return vec4(0)
  const u = p.px / s // one pixel in scene units

  // the car, in its own drawing's units
  const ax = abs((X - 1640) / 1.34)
  const cy = (Y - 646) / 1.34 + 545
  const uc = u / 1.34

  // ---- how much of this pixel the car covers
  let half = -9
  if (cy > 430) half = 9
  if (cy > 462) half = 76
  if (cy > 501) half = 111 + (cy - 502) * 0.2
  if (cy > 540) half = 123 - (cy - 540) * 0.4
  if (cy > 566) half = 112
  if (cy > 587) half = -9
  let car = clamp((half - ax) / uc + 0.5, 0, 1)
  if (cy > 446 && cy < 463 && ax > 24 && ax < 76.5) car = 1
  // the shadow it stands in
  const sh = length(vec2(ax / 128, (cy - 587) / 6))
  if (cy > 580) car = max(car, clamp((1.05 - sh) / 0.15, 0, 1))

  // the conduit: from the wheel round a small bend, up the flank, round a wide one to the roof
  let cable = 99
  let near = 99
  if (ax < 134 && cy > 458 && cy < 592) {
    const q = vec2(ax, cy)
    cable = abs(ax - 124 + (cy - 512) * 0.05)
    if (cy < 512) cable = abs(length(vec2((ax - 76) / 48, (cy - 512) / 44)) - 1) * 46
    if (cy > 552) cable = abs(length(vec2((ax - 98) / 24, (cy - 552) / 28)) - 1) * 26
    if (ax < 76) cable = 99
    car = max(car, clamp((1.2 - cable) / uc + 0.5, 0, 1))
    for (let i = 0; i < 2; i++) {
      const go = fract(time / 1.6 + 0.5 * i)
      const low = clamp(go / 0.27, 0, 1) * 1.5708
      const high = clamp((go - 0.54) / 0.46, 0, 1) * 1.5708
      let at = vec2(98 + 24 * sin(low), 552 + 28 * cos(low))
      if (go > 0.27) at = vec2(122 + 2 * (go - 0.27) / 0.27, 552 - 40 * (go - 0.27) / 0.27)
      if (go > 0.54) at = vec2(76 + 48 * cos(high), 512 - 44 * sin(high))
      near = min(near, length(q - at))
    }
  }

  // ---- the road: steady speed in depth z, so the screen distance goes with 1/z
  const z = 608 / d
  const slope = 608 / (d * d) // depth a scene unit spans here
  const ph = abs(fract(z / ROW + fract(time * SPEED / ROW) + 0.5) - 0.5)
  const line = max(1.1, 0.6 * u) * slope / ROW
  const blur = 0.5 * (SPEED * SHUTTER + u * slope) / ROW
  const row = clamp((line + blur - ph) / (2 * min(line, blur)), 0, 1) * min(1, line / blur)
  const rowA = row * clamp(0.26 + (X - 864) * 0.00094, 0.26, 0.8) * clamp(0.24 + d * 0.0064, 0.3, 1) * (1 - car)

  const g = abs(fract(z / DASH + fract(time * SPEED / DASH)) - 0.5)
  const soft = (SPEED * SHUTTER + u * slope) / DASH
  const dash = clamp((0.11 - g) / soft + 0.5, 0, 1) * clamp((0.012 * d - abs(X - 1640)) / u + 0.5, 0, 1)
  const dashA = dash * 0.62 * clamp((d - 150) / 110, 0, 1) * (1 - car)

  // ---- light on the road under the car
  const breath = 0.5 + 0.5 * sin(time * 2.6)
  const pool = max(0, 1 - length(vec2(ax / 215, (cy - 592) / 36)))
  const poolA = pool * pool * 0.45 * breath * (1 - car)

  const a1 = rowA + dashA * (1 - rowA)
  let rgb = vec3(vec3(1, 0.27, 0.66) * rowA * (1 - dashA) + vec3(1, 0.78, 0.87) * dashA)
  let alpha = max(a1, 0)
  rgb = vec3(rgb + vec3(0.13, 0.83, 0.93) * poolA * (1 - alpha))
  alpha = alpha + poolA * (1 - alpha)

  // ---- tires: seen from behind, the tread climbs
  const lx = abs(ax - 91)
  if (lx < 17.6 && cy > 566.4 && cy < 585 && cable > 3) {
    const t = abs(fract((cy + lx * 0.3) / 10 + fract(time * 7)) - 0.5)
    const block = clamp((0.34 - t) / 0.14, 0, 1) * clamp((lx - 2) / 1.4, 0, 1)
    const curve = 1 - (cy - 567) * (cy - 567) / 400
    rgb = vec3(mix(vec3(0.035, 0.025, 0.08), vec3(0.4, 0.33, 0.62), block) * curve)
    alpha = 1
  }

  // ---- power climbing the conduits
  const spark = clamp((2 - near) / uc + 0.5, 0, 1)
  const halo = max(0, 1 - near / 8)
  const sparkA = max(spark, halo * halo * 0.5)
  rgb = vec3(rgb * (1 - sparkA) + mix(vec3(0.13, 0.83, 0.93), vec3(0.85, 0.99, 1), spark) * sparkA)
  alpha = alpha * (1 - sparkA) + sparkA

  return vec4(rgb, alpha)
})

export default shader({ fps: 60, passes: [drive] })

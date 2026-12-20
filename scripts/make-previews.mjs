// Builds the README pictures in docs/: the whole scene at rest, and one animated clip of
// the car per status. The clips use the mod's own effect CSS from hooks/register.tsx;
// effects that play once in the app (done, error) are retimed into a loop that repeats.
//
//   node scripts/make-previews.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const sceneTs = fs.readFileSync(path.join(root, 'hooks/scene.ts'), 'utf8')
const BASE = JSON.parse(sceneTs.slice(sceneTs.indexOf('= ') + 2).trim())

// The effect constants, from "const WORKING_CSS" up to the approval prompts, with the
// TypeScript annotations stripped so the block runs as plain JavaScript.
const src = fs.readFileSync(path.join(root, 'hooks/register.tsx'), 'utf8').replace(/\r/g, '')
const block = src
  .slice(src.indexOf('const WORKING_CSS'), src.indexOf('// The prompts that wait'))
  .replace(/\)\s*:\s*string(\[\])?\s*\{/g, ') {')
  .replace(/\((\w+): string, (\w+): string\[\]\)/g, '($1, $2)')
  .replace(/\((\w+): string\)/g, '($1)')
const fx = new Function(`${block}; return { WORKING_CSS, DONE_TOP, DONE_CSS, ERROR_CSS, WAITING_CSS }`)()

// Retime every one-shot animation in a CSS string onto one shared period, so the whole
// effect repeats as one: each keyframe stop moves to where it falls in that period, and
// the time before and after holds the first and last frame, as the app's "both" fill does.
function loop(css, period) {
  const frames = {}
  css = css.replace(/@keyframes (\w+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (_, name, body) => {
    frames[name] = [...body.matchAll(/([\d%, fromto]+)\{([^{}]*)\}/g)].map(m => ({
      at: m[1].split(',').map(s => s.trim()).map(s => (s === 'from' ? 0 : s === 'to' ? 100 : parseFloat(s))),
      body: m[2].trim(),
    }))
    return ''
  })
  let extra = ''
  const out = css.replace(
    /animation:\s*(\w+)\s+([\d.]+)s\s+((?:steps\([^)]*\)|[\w-]+))\s+(?:([\d.]+)s\s+)?(\d+|infinite)\s+both;/g,
    (_, name, dur, timing, delay, count) => {
      const d = parseFloat(dur), wait = parseFloat(delay || '0'), n = parseInt(count, 10)
      const stops = frames[name].flatMap(f => f.at.map(p => ({ p, body: f.body }))).sort((a, b) => a.p - b.p)
      const lines = [`0% { ${stops[0].body} }`]
      for (let k = 0; k < n; k++)
        for (const s of stops) lines.push(`${(((wait + (k + s.p / 100) * d) / period) * 100).toFixed(2)}% { ${s.body} }`)
      lines.push(`100% { ${stops[stops.length - 1].body} }`)
      extra += `@keyframes ${name}Loop { ${lines.join(' ')} }`
      return `animation: ${name}Loop ${period}s ${timing} infinite;`
    },
  )
  return out + extra
}

const withFx = (svg, top, css) => svg.replace('</svg>', `${top}<style>${css}</style></svg>`)
// The car and the sky above it, cut out of the full scene, with the status written on a
// band along the bottom: every clip the same size, so a row of them lines up.
const clip = (svg, label) =>
  svg
    .replace(/viewBox="[^"]*" preserveAspectRatio="[^"]*"/, 'viewBox="1330 110 620 700" preserveAspectRatio="xMidYMid slice"')
    .replace(
      /<\/svg>$/,
      '<rect x="1330" y="752" width="620" height="58" fill="#0d0a1a" fill-opacity="0.86" />' +
        '<rect x="1330" y="752" width="620" height="2" fill="#ec4899" />' +
        `<text x="1640" y="792" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="30" font-weight="600" letter-spacing="3" fill="#f0ecff">${label}</text></svg>`,
    )

const docs = path.join(root, 'docs')
fs.mkdirSync(docs, { recursive: true })
const write = (name, svg) => fs.writeFileSync(path.join(docs, name), svg)

write('scene.svg', BASE)
write('idle.svg', clip(BASE, 'IDLE'))
write('working.svg', clip(withFx(BASE, '', fx.WORKING_CSS), 'WORKING'))
write('waiting.svg', clip(withFx(BASE, '', fx.WAITING_CSS), 'WAITING'))
write('done.svg', clip(withFx(BASE, fx.DONE_TOP, loop(fx.DONE_CSS, 5)), 'DONE'))
write('error.svg', clip(withFx(BASE, '', loop(fx.ERROR_CSS, 4.5)), 'ERROR'))
console.log('wrote', fs.readdirSync(docs).join(', '))

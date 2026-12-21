import { atom, read, update } from 'claude-code'
import type { Register, ThemeSetArgs } from 'claude-code'

import type { Mood } from '../types'
import { makeColors } from './make-colors.js'
import { BASE_SCENE } from './scene'

const SCENE_NAME = 'neon-synthwave'

const { theme } = makeColors({
  label: 'Neon Synthwave',
  only: 'dark',
  roles: { accent: '#22d3ee', danger: '#ff5c8a', success: '#34f5be', warning: '#ffd166', pro: '#c084fc' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0d0a1a',
        'surface-1': '#151029',
        'surface-2': '#191330',
        'surface-3': '#1c1535',
        'text-primary': '#f0ecff',
        'text-secondary': '#cfc6ee',
        'text-muted': '#a99cd0',
      },
    },
  },
})

// The time-jump sound, rebuilt from "Warp Drive Initiate" by el_boss on Freesound (CC0,
// freesound.org/s/630037): a low buzzing drive that climbs from about 100 Hz to 250 Hz and
// swells for 1.15 s, a bright edge at its peak, then an abrupt stop, landing on the jump
// flash and the brake lights. Made of the app's own tones and noise, no file.
const JUMP: NonNullable<NonNullable<ThemeSetArgs['sound']>['cues']>['done'] = {
  reverb: 0.2,
  layers: [
    // the drive: a saw rising 16 semitones as its filter opens, with a fast flutter
    { wave: 'saw', notes: ['G2'], glide: 16, attack: 1.15, release: 0.22, gain: 0.5, filter: { type: 'lowpass', hz: 320, to: 2200 }, tremolo: { hz: 11, depth: 0.35 } },
    // its body an octave lower
    { wave: 'square', notes: ['G1'], glide: 16, attack: 1.15, release: 0.22, gain: 0.3, filter: { type: 'lowpass', hz: 380 } },
    // the rush under it
    { wave: 'brown', attack: 1.1, release: 0.25, gain: 0.3, filter: { type: 'lowpass', hz: 220, to: 1400 } },
    // the bright edge at the peak
    { wave: 'triangle', notes: [0, 0, 0, 0, 'E5'], step: 0.29, attack: 0.01, release: 0.18, gain: 0.18, glide: -5 },
    // and the low hit that ends it
    { wave: 'sine', notes: [0, 0, 0, 0, 'E1'], step: 0.29, attack: 0.005, release: 0.3, gain: 0.55, glide: -7 },
  ],
}

// No frost: a blurred panel is worked out again for every frame that moves behind it.
const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE_NAME, glass: { blur: 0, tint: '#0d0a1a', opacity: 0.8 } },
  sound: { cues: { done: JUMP } },
}

// A build that does not take sound refuses the whole set: the look without it.
const SILENT_LOOK: ThemeSetArgs = { colors: LOOK.colors, backdrop: LOOK.backdrop }

const mood = atom({ plugin: 'neon-synthwave', key: 'mood' } as const, { mode: 'idle', n: 0 } as Mood)

// The scene is still at rest. A status lights the car: the underglow, brake lights and hazard
// lamps already sit dark in the scene (classes ug-cyan, ug-red, brake, hazard, tread), and an
// effect is only CSS that switches them on. Small areas, no blur, so a frame costs little.
// Every light changes slowly: at most one on/off swing per second.

// Working on the desktop: a still scene with the lights on, and what moves left out of it.
// hooks/drive.ts plays that over it on the GPU.
const DRIVING_CSS = '.still, .far { opacity: 0; } .ug-cyan { opacity: 0.6; } .cable-glow { opacity: 0.7; }'

// Working where no shader plays (mobile): the wheels roll and the cyan underglow breathes.
const WORKING_CSS =
  // Only transform and opacity move here: the graphics card carries those without painting
  // the scene again. Anything else (dash offsets, widths, colors) repaints all of it.
  // Seen from behind, a rolling tire's tread climbs. One chevron is 10 high.
  '.tread { animation: treadRoll 0.13s linear infinite; }' +
  '@keyframes treadRoll { to { transform: translateY(-10px); } }' +
  '.chassis { animation: ride 1.3s ease-in-out infinite; }' +
  '@keyframes ride { 0%, 100% { transform: translate(0, 0); } 18% { transform: translate(0.3px, -1.1px); } 34% { transform: translate(0, 0.5px); } 55% { transform: translate(-0.4px, -0.7px); } 78% { transform: translate(0, 0.6px); } }' +
  // The road comes on in true perspective: at a steady speed the distance on screen goes
  // with 1/z. Each stop halves z, so the same curve fits every stretch between two stops.
  '.still { opacity: 0; }' +
  '.run { animation: runRow 3.75s cubic-bezier(0.333, 0.167, 0.667, 0.333) infinite; }' +
  '.run-near { animation-name: runNear; }' +
  '@keyframes runRow { 0% { transform: translateY(76px); opacity: 0; } 53.33% { transform: translateY(152px); opacity: 1; } 80% { transform: translateY(304px); opacity: 1; } 93.33% { transform: translateY(608px); opacity: 1; } 100% { transform: translateY(1216px); opacity: 1; } }' +
  '@keyframes runNear { 0% { transform: scale(0.125); opacity: 0; } 53.33% { transform: scale(0.25); opacity: 1; } 80% { transform: scale(0.5); opacity: 1; } 93.33% { transform: scale(1); opacity: 1; } 100% { transform: scale(2); opacity: 1; } }' +
  '.ug-cyan { animation: ugBreathe 2.4s ease-in-out infinite alternate; }' +
  '@keyframes ugBreathe { from { opacity: 0.35; } to { opacity: 1; } }' +
  // The stars above the sun twinkle, staggered. Tiny dots in the right third only.
  '.tw-a { animation: twinkle 2.8s ease-in-out infinite alternate; }' +
  '.tw-b { animation: twinkle 3.6s ease-in-out -1.3s infinite alternate; }' +
  '.tw-c { animation: twinkle 4.4s ease-in-out -2.2s infinite alternate; }' +
  '@keyframes twinkle { from { opacity: 1; } to { opacity: 0.15; } }' +
  // The conduits carry power to the reactor: a faint cyan glow and dots of light climbing them.
  '.cable-glow { animation: ugBreathe 2.4s ease-in-out infinite alternate; }' +
  '.pulse { animation: climb 1.4s linear infinite; }' +
  '@keyframes climb { 0% { transform: translate(862.0px, 580.0px); opacity: 0; } 12.5% { transform: translate(845.7px, 571.2px); opacity: 1; } 25% { transform: translate(838.3px, 554.4px); opacity: 1; } 37.5% { transform: translate(837.2px, 535.7px); opacity: 1; } 50% { transform: translate(836.2px, 517.0px); opacity: 1; } 62.5% { transform: translate(839.5px, 498.8px); opacity: 1; } 75% { transform: translate(850.5px, 483.8px); opacity: 1; } 87.5% { transform: translate(866.2px, 473.8px); opacity: 1; } 100% { transform: translate(884.0px, 468.0px); opacity: 0; } }'

// Done: a time jump. Jagged bolts crackle around the car in three short bursts while the
// reactor brightens, then one cyan jump flash, then the brake lights flare over a cyan
// underglow and everything fades. Bolts are drawn without blur: a wide faint cyan stroke
// under a thin white core. Each bolt shows at most twice, so no spot flashes 3+ times a second.
const CAR_SPACE = 'translate(1640, 646) scale(1.34) translate(-960, -545)'

function bolt(points: string): string {
  return (
    `<polyline points="${points}" stroke="#22d3ee" stroke-width="6" stroke-opacity="0.35" />` +
    `<polyline points="${points}" stroke="#f0feff" stroke-width="1.6" />`
  )
}

const BOLTS_A = [
  '830,562 814,544 826,531 806,515 821,500 801,484 812,470',
  '872,463 858,449 873,440 859,427 878,417',
  '814,544 798,548 790,538',
]
const BOLTS_B = [
  '1090,562 1106,543 1094,530 1114,514 1099,499 1119,483 1108,469',
  '1048,463 1062,449 1047,440 1061,427 1042,417',
  '1106,543 1122,547 1130,537',
]
const BOLTS_C = [
  '878,455 898,437 916,446 938,425 960,414 982,425 1004,446 1022,437 1042,455',
  '848,585 830,597 852,602 834,616 846,624',
  '1072,585 1090,597 1068,602 1086,616 1074,624',
]

const group = (cls: string, lines: string[]) =>
  `<g class="${cls}" fill="none" stroke-linecap="round" stroke-linejoin="round">${lines.map(bolt).join('')}</g>`

const DONE_TOP =
  `<g transform="${CAR_SPACE}">` +
  '<g class="reactor-flash"><ellipse cx="960" cy="436" rx="44" ry="54" fill="url(#reactorHalo)" />' +
  '<rect x="954" y="425" width="12" height="32" rx="2" fill="#e0fbff" /></g>' +
  group('bolt bolt-a', BOLTS_A) +
  group('bolt bolt-b', BOLTS_B) +
  group('bolt bolt-c', BOLTS_C) +
  '</g>'

const DONE_CSS =
  '.bolt, .reactor-flash { opacity: 0; }' +
  '.bolt-a { animation: boltA 2.6s steps(1, end) 1 both; }' +
  '.bolt-b { animation: boltB 2.6s steps(1, end) 1 both; }' +
  '.bolt-c { animation: boltC 2.6s steps(1, end) 1 both; }' +
  '@keyframes boltA { 0% { opacity: 0; } 2% { opacity: 1; } 8% { opacity: 0; } 20% { opacity: 1; } 25% { opacity: 0; } 100% { opacity: 0; } }' +
  '@keyframes boltB { 0% { opacity: 0; } 8% { opacity: 1; } 14% { opacity: 0; } 28% { opacity: 1; } 33% { opacity: 0; } 100% { opacity: 0; } }' +
  '@keyframes boltC { 0% { opacity: 0; } 14% { opacity: 1; } 19% { opacity: 0; } 34% { opacity: 1; } 44% { opacity: 0; } 100% { opacity: 0; } }' +
  '.reactor-flash { animation: reactorCharge 2.6s ease-in 1 both; }' +
  '@keyframes reactorCharge { 0% { opacity: 0; } 40% { opacity: 1; } 100% { opacity: 0; } }' +
  '.time-flash { animation: jumpFlash 2.8s ease-out 1 both; }' +
  '@keyframes jumpFlash { 0%, 40% { opacity: 0; } 46% { opacity: 0.6; } 100% { opacity: 0; } }' +
  '.brake { animation: brakeTap 3s ease-out 1 both; }' +
  '@keyframes brakeTap { 0%, 40% { opacity: 0; } 46% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }' +
  '.ug-cyan { animation: lightFade 3.6s ease-out 1 both; }' +
  '@keyframes lightFade { 0%, 38% { opacity: 0; } 46% { opacity: 1; } 100% { opacity: 0; } }' +
  // Right after the jump a shooting star crosses the sky above the sun, once.
  '.shoot { animation: shootStar 1.1s ease-in 1.3s 1 both; }' +
  // The conduits surge with the reactor's charge, peak on the jump, then fade.
  '.cable-glow, .cable-flow { stroke: #cffafe; animation: cableSurge 3.2s ease-out 1 both; }' +
  '@keyframes cableSurge { 0% { opacity: 0; } 34% { opacity: 0.7; } 44% { opacity: 1; } 100% { opacity: 0; } }' +
  '@keyframes shootStar { 0% { transform: translate(1900px, 40px); opacity: 0; } 15% { opacity: 1; } 80% { opacity: 1; } 100% { transform: translate(1340px, 211px); opacity: 0; } }'

// Error: brake lights, underglow and conduits swell red three times, about once a second,
// then stay lit at a low red until the next message. No amber: that means waiting.
const ERROR_CSS =
  '.brake, .ug-red { animation: errorPulse 3.4s ease-in-out 1 both; }' +
  '.cable-glow, .cable-flow { stroke: #f43f5e; animation: errorPulse 3.4s ease-in-out 1 both; }' +
  '@keyframes errorPulse { 0% { opacity: 0; } 10% { opacity: 1; } 24% { opacity: 0.25; } 38% { opacity: 1; } 52% { opacity: 0.25; } 66% { opacity: 1; } 100% { opacity: 0.5; } }' +
  '.star-field { animation: starDim 3.4s ease-in-out 1 both; }' +
  '@keyframes starDim { 0% { opacity: 1; } 25% { opacity: 0.2; } 100% { opacity: 1; } }'

// Waiting on the person (a permission or sandbox prompt): the car stands still with its
// hazard lights blinking, one blink every 1.2 s, until the prompt is answered.
const WAITING_CSS =
  '.hazard { animation: hazardBlink 1.2s steps(1, end) infinite; }' +
  '.ug-amber { animation: hazardBlink 1.2s steps(1, end) infinite; }' +
  '.cable-glow, .cable-flow { stroke: #fbbf24; animation: hazardBlink 1.2s steps(1, end) infinite; }' +
  '@keyframes hazardBlink { 0% { opacity: 1; } 50% { opacity: 0; } }'

// The prompts that wait on the person's approval.
const APPROVALS = new Set(['permission prompt', 'sandbox request'])

function withEffect(top: string, css: string, n: number): string {
  // The id changes per event, so the same effect twice in a row still restarts.
  const marker = `<g id="mood-${n}"></g>`

  return BASE_SCENE.replace('</svg>', `${top}<style>${css}</style>${marker}</svg>`)
}

function sceneFor(m: Mood): string {
  switch (m.mode) {
    case 'working':
      return withEffect('', WORKING_CSS, m.n)
    case 'waiting':
      return withEffect('', WAITING_CSS, m.n)
    case 'done':
      return withEffect(DONE_TOP, DONE_CSS, m.n)
    case 'error':
      return withEffect('', ERROR_CSS, m.n)
    default:
      return BASE_SCENE
  }
}

const ALT: Record<Mood['mode'], string> = {
  idle: 'A neon synthwave highway at sunset with a time-machine car parked toward the sun',
  working: 'The car drives with a cyan underglow while Claude is working',
  done: 'The car brakes and flashes cyan: the turn is finished',
  waiting: 'The car waits with its hazard lights blinking: Claude needs your approval',
  error: 'The car glows red: the turn ended with an error',
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await update($, mood, (m): Mood => ({ mode: 'idle', n: m.n }))
    const set = await $.theme.set(LOOK).catch(async (err: unknown) => {
      const why = err instanceof Error ? err.message : String(err)
      $.ui.toast(`Neon Synthwave: sound left out (${why})`)
      // A toast is gone in seconds: keep the reason in the status line too.
      $.ui.status(`Neon Synthwave: sound left out: ${why}`)

      return $.theme.set(SILENT_LOOK)
    })

    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, mood, (m): Mood => ({ mode: 'working', n: m.n + 1 }))
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      const mode: Mood['mode'] = e.reason === 'answer' ? 'done' : e.reason === 'error' ? 'error' : 'idle'
      await update($, mood, (m): Mood => ({ mode, n: m.n + 1 }))
    }

    return next(e)
  })

  // An approval prompt shows the hazard lights; answering it goes back to working.
  on('session.state', async ($, e, next) => {
    const result = await next(e)
    const m = await read($, mood)

    if (e.status === 'waiting' && e.waitingFor !== undefined && APPROVALS.has(e.waitingFor)) {
      if (m.mode !== 'waiting') {
        await update($, mood, (x): Mood => ({ mode: 'waiting', n: x.n + 1 }))
      }
    } else if (m.mode === 'waiting') {
      const mode: Mood['mode'] = e.status === 'busy' ? 'working' : 'idle'
      await update($, mood, (x): Mood => ({ mode, n: x.n + 1 }))
    }

    return result
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE_NAME) {
      return next(e)
    }

    const m = await read($, mood)
    if (e.surface === 'desktop' && m.mode === 'working') {
      const { Shader, Svg } = $.ui.resolve(e)

      return (
        <Shader module="./drive.ts">
          <Svg source={withEffect('', DRIVING_CSS, 0)} alt={ALT.working} />
        </Shader>
      )
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={sceneFor(m)} alt={ALT[m.mode]} isInteractive />
  })
}

import { expect, test } from 'claude-code/testing'
import type { TurnCompleteInput, TurnStartInput } from 'claude-code'

const BACKDROP = {
  plugin: 'neon-synthwave',
  component: 'Backdrop',
  surface: 'desktop',
  props: { scene: 'neon-synthwave', plugin: 'neon-synthwave', glass: { blur: 14, opacity: 0.62 } },
} as const

const start = { text: 'go', turnId: 't1' } as unknown as TurnStartInput
const finish = (reason: 'answer' | 'error' | 'aborted') =>
  ({ reason, answer: '', durationMs: 1, isAborted: reason === 'aborted', turnId: 't1' }) as unknown as TurnCompleteInput


test('the backdrop follows the agent: working, then done, then error', async ($, on) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))

  expect(await sceneSource($)).not.toContain('.still, .far { opacity: 0; }')

  await $.turn.start(start)
  // Driving: the desktop plays drive.ts over a still picture, so nothing in the Svg may move.
  const driving = await sceneSource($)
  expect(driving).toContain('.still, .far { opacity: 0; }')
  expect(driving).not.toContain('animation: runRow')
  expect(driving).not.toContain('infinite')

  await $.turn.complete(finish('answer'))
  const done = await sceneSource($)
  expect(done).toContain('brakeTap')
  expect(done).toContain('shootStar')
  expect(done).not.toContain('.still, .far')

  await $.turn.start(start)
  await $.turn.complete(finish('error'))
  const failed = await sceneSource($)
  expect(failed).toContain('errorPulse')
  expect(failed).not.toContain('hazardBlink')

  await $.turn.start(start)
  await $.turn.complete(finish('aborted'))
  const idle = await sceneSource($)
  expect(idle).not.toContain('errorPulse')
  expect(idle).not.toContain('hazardBlink')
  expect(idle).not.toContain('brakeTap')
})

test('a subagent turn leaves the backdrop alone', async ($, on) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)

  await $.turn.start({ ...start, agentId: 'sub' } as TurnStartInput)
  expect(await sceneSource($)).not.toContain('.still, .far { opacity: 0; }')
})

test('an approval prompt blinks the hazard lights until it is answered', async ($, on) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('session.state', (_, e) => ({ status: e.status }))

  await $.turn.start(start)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  const waiting = await sceneSource($)
  expect(waiting).toContain('hazardBlink 1.2s')
  expect(waiting).not.toContain('.still, .far { opacity: 0; }')

  await $.session.state({ status: 'busy' })
  expect(await sceneSource($)).toContain('.still, .far { opacity: 0; }')
})

test('the lights a status switches on are in the scene', async ($) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  const scene = await sceneSource($)

  for (const light of ['class=\\"shoot\\"', 'star-field', 'tw-a', 'ug-cyan', 'ug-red', 'class=\\"brake\\"', 'class=\\"hazard\\"', 'class=\\"tread\\"', 'jump-arc']) {
    expect(scene).toContain(light)
  }
  expect(scene).not.toContain('infinite;')
})

test('the scene stays under the size the desktop app redraws', async ($, on) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))
  // The app rewrites a still scene and drops it past 131,072 characters. This one is mostly
  // long paths, which hardly grow: measured in a browser, done (the longest) goes from
  // 86,000 to about 92,000. 95,000 as source keeps a wide margin.
  await $.turn.start(start)
  await $.turn.complete(finish('answer'))
  const longest = await sceneSource($)
  expect(longest).toContain('brakeTap')
  expect(longest.length < 95000).toBe(true)
})

test('the road runs in a shader on the desktop, in the Svg on mobile', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  await $.turn.start(start)

  const desktop = await $.ui.mount(BACKDROP)
  expect(JSON.stringify(await desktop.find({ type: 'Shader' }))).toContain('drive.ts')
  await desktop.unmount()

  const mobile = await $.ui.mount({ ...BACKDROP, surface: 'mobile' })
  const svg = JSON.stringify(await mobile.find({ type: 'Svg' }))
  await mobile.unmount()
  expect(svg).toContain('runNear')
  // A dash offset would repaint the whole scene every frame.
  expect(svg).not.toContain('stroke-dashoffset')
})

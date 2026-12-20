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

  expect(await sceneSource($)).not.toContain('ugBreathe')

  await $.turn.start(start)
  expect(await sceneSource($)).toContain('ugBreathe')

  await $.turn.complete(finish('answer'))
  const done = await sceneSource($)
  expect(done).toContain('brakeTap')
  expect(done).toContain('shootStar')
  expect(done).not.toContain('ugBreathe')

  await $.turn.start(start)
  await $.turn.complete(finish('error'))
  expect(await sceneSource($)).toContain('hazardBlink')

  await $.turn.start(start)
  await $.turn.complete(finish('aborted'))
  const idle = await sceneSource($)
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
  expect(await sceneSource($)).not.toContain('ugBreathe')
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
  expect(waiting).not.toContain('ugBreathe')

  await $.session.state({ status: 'busy' })
  expect(await sceneSource($)).toContain('ugBreathe')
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

test('the scene stays under the size the desktop app redraws', async ($) => {
  const sceneSource = async (_: unknown): Promise<string> => {
    const ui = await $.ui.mount(BACKDROP)
    const svg = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return JSON.stringify(svg)
  }
  const longest = await sceneSource($)
  expect(longest.length < 55000).toBe(true)
})


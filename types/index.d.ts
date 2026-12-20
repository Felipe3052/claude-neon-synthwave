/** What the backdrop shows: the agent's state, and a count that restarts one-shot effects. */
export type Mood = {
  mode: 'idle' | 'working' | 'waiting' | 'done' | 'error'
  n: number
}

declare module 'claude-code' {
  interface PluginState {
    'neon-synthwave': { mood: Mood }
  }
}

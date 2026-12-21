# Neon Synthwave for Claude

A look for the Claude desktop app: a synthwave night drive with the Bernese Alps
seen from Bern, a time-machine car on the road, and status lights.

![The scene at rest](docs/scene.svg)

<p align="center">
  <img src="docs/idle.svg" width="152" alt="Idle">
  <img src="docs/working.svg" width="152" alt="Working">
  <img src="docs/waiting.svg" width="152" alt="Waiting for you">
  <img src="docs/done.svg" width="152" alt="Done">
  <img src="docs/error.svg" width="152" alt="Error">
</p>

| Status | The car |
|---|---|
| **Idle** | parked, taillights on |
| **Working** | the road rushes by, wheels roll, cyan underglow pulses, power climbs the cables, stars twinkle |
| **Waiting** for your approval | hazard lights, underglow and cables blink amber until you answer |
| **Done** | lightning time jump, the cables surge, brake lights, a shooting star, and a warp sound if theme sound is on |
| **Error** | brake lights, underglow and cables swell red three times, then keep a faint glow until your next message; the sky dims |

In the app, done and error play once; the clips here repeat them.

The look shows in the Claude desktop app and on mobile, not in the terminal or an editor.
The sound plays once you turn on theme sound with the speaker in the session's title bar.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install neon-synthwave --marketplace Felipe3052/claude-neon-synthwave
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it everywhere).

From a shell:

```
claude plugin install neon-synthwave --marketplace Felipe3052/claude-neon-synthwave
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with
`Felipe3052/claude-neon-synthwave`, then Add plugin.

No GitHub account is needed to install it.

## Changing the scene

`scene/backdrop.svg` is the backdrop; `scripts/build-scene.py` turns it into
`hooks/scene.ts`. The mountains come from `scripts/make-swiss.py`, which draws the real
skyline from `scripts/bern-skyline.json`. `node scripts/make-previews.mjs` rebuilds the
pictures in `docs/`.

## Credits

Mountain skyline: [PeakFinder](https://www.peakfinder.com), view from the Gurten above Bern,
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Done sound: rebuilt from synth tones after
[Warp Drive Initiate](https://freesound.org/s/630037/) by el_boss on Freesound (CC0).

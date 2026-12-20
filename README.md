# Neon Synthwave for Claude

A look for the Claude desktop app: a synthwave night drive with the Bernese Alps
seen from Bern, a time-machine car on the road, and status lights.

![The scene at rest](docs/scene.svg)

| Idle | Working | Waiting for you | Done | Error |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/idle.svg" width="150" alt="Idle"> | <img src="docs/working.svg" width="150" alt="Working"> | <img src="docs/waiting.svg" width="150" alt="Waiting"> | <img src="docs/done.svg" width="150" alt="Done"> | <img src="docs/error.svg" width="150" alt="Error"> |
| parked, taillights on | wheels roll, cyan underglow pulses, stars twinkle | hazard lights blink until you answer | lightning time jump, brake lights, a shooting star, and a sound if theme sound is on | hazard lights blink three times, red glow, the sky dims |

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

This repository is private: the install works for people invited to it on GitHub whose
computer already holds a GitHub credential (an SSH key, or `gh auth login` then
`gh auth setup-git`).

## Changing the scene

`scene/backdrop.svg` is the backdrop; `scripts/build-scene.py` turns it into
`hooks/scene.ts`. The mountains come from `scripts/make-swiss.py`, which draws the real
skyline from `scripts/bern-skyline.json`. `node scripts/make-previews.mjs` rebuilds the
pictures in `docs/`.

## Credits

Mountain skyline: [PeakFinder](https://www.peakfinder.com), view from the Gurten above Bern,
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

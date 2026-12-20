# Neon Synthwave for Claude

A look for the Claude desktop app: a synthwave night drive with the Bernese Alps
seen from Bern, a time-machine car on the road, and status lights:

| Claude is … | The car |
|---|---|
| working | wheels roll, cyan underglow pulses, stars twinkle |
| done | lightning time jump, brake lights, a shooting star (and a sound, if theme sound is on) |
| waiting for your approval | hazard lights blink until you answer |
| hitting an error | hazard lights blink three times, red glow, the sky dims |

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
skyline from `scripts/bern-skyline.json`.

## Credits

Mountain skyline: [PeakFinder](https://www.peakfinder.com), view from the Gurten above Bern,
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

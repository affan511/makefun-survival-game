# makefun-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/affan511/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/affan511/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberwild — a complete survival game that runs offline in a desktop browser from static files. Gather wood, stone and berries by day, build a campfire and wooden walls before dark, and hold the firelight against the wolves that hunt at night. Health and hunger, a small inventory, a full day/night cycle with dawn and dusk, and a score for every day survived.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` and its ES modules are all the game needs. Node 22.18 or later runs `main.ts`, which hands the game in.

## How to play

- **WASD / arrows** — move
- **Space (hold)** — gather wood, stone and berries; fight wolves up close
- **E** — eat a berry (+25 hunger)
- **1** — build a campfire (5 wood, 3 stone): its light keeps wolves back and slowly heals you
- **2** — build a wooden wall (4 wood)
- **P** — pause, **M** — mute

Hunger drains faster at night. Wolves howl in at dusk and fear the firelight — they pace its edge looking for a way in. Survive as many days as you can; every day survived, resource gathered, structure built and wolf driven off adds to your score.

## Screenshots

![Day one — gathering by the campfire](screenshots/1-day.jpg)
![Harvest — berries and stone](screenshots/2-harvest.jpg)
![Night — wolves at the fire's edge](screenshots/3-night.jpg)
![Dusk — the pack closes in](screenshots/4-dusk.jpg)

---

<sub>Entered on [make.fun](https://make.fun/?ref=affan151&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

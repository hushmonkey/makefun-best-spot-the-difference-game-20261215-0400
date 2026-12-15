# Spot the Difference: Lost Relics

An atmospheric spot-the-difference game set in ancient ruins. Find the subtle differences between two near-identical scenes before time runs out.

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/hushmonkey/makefun-best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/hushmonkey/makefun-best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

## How to Play

1. Open `game/index.html` in a desktop browser (Chrome, Firefox, Edge, Safari)
2. Two side-by-side scenes appear: **Original** (left) and **Altered** (right)
3. Click/tap on differences in either panel
4. Found differences are marked with a green checkmark
5. Find all differences before the timer expires to advance
6. Use the **Hint** button (cooldown: 15s, max 2 per level) to reveal a difference

## Features

- **5 hand-crafted levels** with increasing difficulty (6 → 14 differences)
- **Procedural scene generation** - each level has unique temple, crypt, library, vault, or observatory themes
- **8 artifact types** (vases, statues, chests, scrolls, crystals, lanterns, masks, orbs) with multiple variants
- **Multiple difference types**: removed artifacts, color shifts, size changes, rotation changes, variant swaps, moved objects, added/removed/changed details
- **Scoring system**: time bonus + find bonus + level completion
- **Hint system** with cooldown
- **Keyboard accessible** (press `H` for hint, `Enter` to advance)
- **Touch/mouse support** for desktop and tablet
- **Responsive design** works on various screen sizes
- **No external dependencies** - pure vanilla JS/HTML/CSS

## Development

### Run locally

```bash
# Serve the game directory
cd game
npx serve .
# or
python3 -m http.server 8080
```

Then open http://localhost:8080 (or 3000/8080)

### Build for submission

The entrypoint is `main.ts` which copies `game/` and `screenshots/` to the output directory and generates `dossier.json`.

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

| Level 1 - Temple | Level 2 - Crypt | Level 3 - Library |
|------------------|-----------------|-------------------|
| ![Level 1](screenshots/1-start.jpg) | ![Level 2](screenshots/2-play.jpg) | ![Level 3](screenshots/3-end.jpg) |

## License

MIT License - see [LICENSE](LICENSE) for details.

---

Built for the [Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400) competition on make.fun.
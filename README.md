# Dodgeball Duel

A fast 3D arcade dodgeball game for the browser, built with Vite, TypeScript and Three.js.

Catch it, dodge it, duck it, throw it back harder. Five rivals stand between you and the City League title.

**Play:** https://1sakshm.github.io/dodgeball-duel/

## Run

```bash
npm install
npm run dev      # http://localhost:5173/dodgeball-duel/
npm test         # headless match-engine tests
npm run build
```

## Modes

- **Career.** Five rivals, each with their own style, AI personality, team kit and scouting report. Beat one to unlock the next; progress is saved locally.
- **Quick match.** Any unlocked rival, with 0:45, 1:00 or 1:30 rounds.
- **Practice.** Coach Bea feeds you throws forever, so you can learn catches, dodges and ducks.

| # | Rival | Style | Weakness |
| --- | --- | --- | --- |
| 1 | **Rookie** · Jess Park | Wild thrower | Slow, loopy throws: catch them |
| 2 | **The Wall** · Marcus Okoye | Catcher | Curveballs |
| 3 | **Slingshot** · Rina Sato | Sniper | Poor hands, punishable reloads |
| 4 | **Ghost** · Leo Vance | Dodger | Quick throws, hooks after his rolls |
| ★ | **The Captain** · Dana Cross | Complete player | Mix it up and build your special |

## Controls

| Action | Keyboard / mouse | Gamepad |
| --- | --- | --- |
| Move | `WASD` / arrows | Left stick |
| Sprint | hold `Shift` | LB |
| Throw | hold and release `J` / left mouse | RT |
| Curve the throw | hold `A` or `D` as you release | stick |
| Catch (or block, while holding a ball) | `K` / right mouse | A / RB |
| Dodge roll | `Space` | B |
| Duck | hold `C` / `Ctrl` | LT |
| Special (Fireball) | `F` | Y |
| Pause | `Esc` / `P` | Start |

On touch devices an on-screen pad and buttons appear automatically.

## Rules and mechanics

- **Opening rush.** Three balls on the centre line. Sprint for them at the whistle. You can't cross the centre line.
- **Hearts.** Three each. A hit costs one, and having your throw caught costs one. A knockout wins the round; best of three rounds wins the match. If hearts are level at the buzzer, it goes to sudden death.
- **Throwing.** Charge for speed, and curve with lateral input at release. Throws lead a moving target and aim low at duckers. The ball is dead once it touches the floor or a wall.
- **Catching.** Press catch as the ball arrives. The ring at your feet shrinks as a throw comes in, and catching when it flashes white is a **perfect catch**. If you're holding a ball, catch becomes a block.
- **Dodging and ducking.** A dodge roll has invincibility frames, and a late roll earns a near-miss bonus. Ducking lets chest-high throws pass over.
- **Special.** Hits, catches, perfect catches, blocks and near misses fill a meter. When it's full, throw a Fireball: two hearts of damage, and it can only be caught perfectly.
- **Shot clock.** Hold a ball for 7 seconds and you throw it automatically.

## Tech

- `src/game/Match.ts`: fixed-step simulation (ball physics with gravity, bounces, walls and curve; aim lead; catch, perfect-catch and block windows; dodge invincibility frames; ducking; rounds; sudden death; shot clock; practice mode)
- `src/game/ai.ts`: rival brains (threat prediction, reaction time, catch-timing skill, dodges, ducks, blocks, ball hunting, positioning, curve and specials)
- `src/render/Athlete.ts`: Quaternius characters with retargeted animation, hair rebound to the body skeleton, and team kits painted on by shader
- `src/render/Gym.ts`: procedural gym (hardwood with court markings, padded walls, bleachers, animated crowd, high-bay lights, banners, live scoreboard)
- `src/render/Balls.ts`: balls, floor shadows, throw trails and the catch-timing ring
- `src/render/Renderer.ts`: camera director and event-driven effects; `PostFX.ts` adds bloom and grading
- `src/audio/Sound.ts`: Web Audio, with synthesised whistles, buzzer, bounces, catches and throws
- `src/ui/`: menus, rival select, HUD, results, settings, how to play, touch controls

All assets are CC0 (Quaternius, OpenGameArt) or OFL fonts. See [CREDITS.md](CREDITS.md).

---

Made with [Alan](https://tryalan.ai).

# Snake — Mini Arcade

A polished, dependency-free snake game built with HTML, CSS and a single canvas.
The board is a wide grid (up to 42×22 on large screens) that scales to fill your screen —
no build step, no server.

## Play

Open `index.html` in any browser.

To serve it locally instead:

```powershell
npx serve .
```

## Controls

| Action      | Keys                       |
|-------------|----------------------------|
| Move        | Arrow keys / WASD          |
| Pause       | Space (or `P`)             |
| Restart     | `R`                        |
| Mute        | `M`                        |
| Start       | Enter, Space, or any arrow |

On touch devices, swipe on the board or use the on-screen **Move** pad — it is always
visible, with a pause button in the center. Buttons respond instantly on touch and
give a short haptic tap where supported.

## Fighting the CPU

The first rival appears at **level 3** after a short warning. Every two levels after
that another CPU joins (up to **6** at once), and each one picks a random color so
rivals are easy to tell apart.

From **level 5** the CPUs switch tactics: one rival is marked with a red ring and the
side panel shows a **CPU hunting your tail** warning. It pathfinds straight for your
last segment, so a long tail is a liability. Bite back — you can cut CPUs down too.

- **Bite its body** — steer your head into any body segment to sever everything from
  that point back. You score for every severed segment and the CPU keeps its head.
- **Watch your tail** — CPUs can bite your body the same way and eat your tail. If a
  CPU cuts you below 3 segments, the run ends. A pulsing target ring marks the tail
  being hunted.
- **Neck bite** — cut a CPU down below 3 segments and it is destroyed.
- **Head-on clash** — an equal or longer player wins; a longer CPU ends the run.
- **Blocks** — CPUs crash into blocks too, which takes them out of the fight.

Each kill awards **+100**, and every bite shows a floating score plus a board banner.
The side panel shows **you vs the longest CPU**, your **CPU downs**, and **tails lost**
whenever rivals are active.

## Features

- **Wide, adaptive board** — a 36×24 field on desktop (42×22 on ultrawide, 24×34 on
  phones), sized dynamically to fill the viewport, with a fullscreen toggle.
- **Rival CPUs that fight back** — from level 3 rival snakes join, each with a random
  color, chase the same meat and score their own points. Another CPU arrives every two
  levels (up to six). From level 5 one rival hunts your tail with a red ring and target
  marker. Bite through a body to sever segments (you keep the points), but CPUs can eat
  your tail the same way. Clash head-on — the longer snake wins. Touch a head while
  shorter and the run ends. Downed CPUs respawn a few seconds later, and the HUD shows
  your length, the longest CPU, CPU downs and tails lost for duel planning.
- **Meat waves** — food appears in random batches of one, two or three pieces, so
  there is always more than one piece to chase.
- **Level hazards** — every level-up drops a new **block** and a new linked **hole
  pair** onto the board. Blocks stop snakes cold; plan your route around them.
- **Linked holes** — new holes arrive in matching numbered pairs. Enter one hole and
  you instantly pop out of its partner instead of dying, for both you and the CPUs.
- **Level 30 win** — survive and keep eating until level 30 to clear the game.
- **Smooth movement** — both snakes glide between cells instead of jumping.
- **Three speeds** — Relaxed, Classic and Turbo, remembered between sessions.
- **Wrap mode** — optionally pass through walls instead of dying.
- **Levels** — clear 5 meats to level up; speed and payout increase each level.
- **Effects** — particle bursts, floating score, fight banners, screen shake and a
  death flash.
- **Progress HUD** — score, best, level and CPU score chips, a next-level progress bar,
  a live win target, duel lengths, CPU downs, tails lost and a tail-hunt warning.
- **Clear feedback** — menus carry a board legend, and the game-over card shows your
  score, level, final length and CPU takedowns.
- **Auto-pause** when the tab loses focus.
- **Touch controls** — swipe gestures plus an always-visible arrow pad (up, down,
  left, right) with a central pause button.

Best score is stored in `localStorage`.

## Files

- `index.html` — page structure
- `style.css` — responsive layout and visuals
- `snake.js` — game logic, input and canvas rendering

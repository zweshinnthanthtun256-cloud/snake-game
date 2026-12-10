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

The rival appears at **level 3** after a short warning.

- **Bite its body** — steer your head into any body segment to sever everything from
  that point back. You score for every severed segment and the CPU keeps its head.
- **Neck bite** — cut it down below 3 segments and the CPU is destroyed.
- **Head-on clash** — equal or longer snakes win; a shorter snake loses the run.
- **Let it crash** — if the CPU runs into your body it goes down and you get the
  takedown bonus.

Each kill awards **+100**, and every bite shows a floating score plus a board banner.
The side panel shows **you vs CPU length** whenever the rival is active.

## Features

- **Wide, adaptive board** — a 36×24 field on desktop (42×22 on ultrawide, 24×34 on
  phones), sized dynamically to fill the viewport, with a fullscreen toggle.
- **Rival CPU that fights back** — from level 3 a cyan computer snake joins,
  chases the same food and scores its own points. Bite through its body to sever
  segments (you keep the points), or clash head-on — the longer snake wins. Touch
  its head while shorter and the run ends. It respawns a few seconds after going
  down, and the HUD shows both lengths for duel planning.
- **Smooth movement** — both snakes glide between cells instead of jumping.
- **Three speeds** — Relaxed, Classic and Turbo, remembered between sessions.
- **Wrap mode** — optionally pass through walls instead of dying.
- **Levels** — clear 5 dots to level up; speed and payout increase each level.
- **Effects** — particle bursts, floating score, fight banners, screen shake and a
  death flash.
- **Progress HUD** — score, best, level, CPU score, duel lengths and a next-level
  progress bar.
- **Auto-pause** when the tab loses focus.
- **Touch controls** — swipe gestures plus an always-visible arrow pad (up, down,
  left, right) with a central pause button.

Best score is stored in `localStorage`.

## Files

- `index.html` — page structure
- `style.css` — responsive layout and visuals
- `snake.js` — game logic, input and canvas rendering

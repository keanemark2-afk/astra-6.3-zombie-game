# Dead Shift

**Double-click [Dead Shift.html](Dead%20Shift.html) in Finder to play.** It runs offline in a modern browser with WebGL 2. All game code, music, fonts and artwork travel with that single file. Use Chrome or Safari on a Mac. If Finder opens a text editor, use **Open With** and pick a browser.

[Watch 18 seconds of gameplay](previews/gameplay.mp4) · [See the arsenal](previews/arsenal.jpg)

![The opening wave at the Sunset Motel](previews/motel.jpg)

## Your first shift

1. Select the location under **Start Game** to switch between **Sunset Motel** and **Midnight Drive-In**. Try the motel first. For a slower introduction, choose **Settings → Difficulty → Sightseer**.
2. Choose any starter in **Arsenal**, or start with the Rattler. All twelve weapons are available immediately.
3. Survive six waves. Follow the red dots on the radar, dodge the warning rings and collect green health kits and gold ammo crates by walking over them. A headshot earns extra points. Quick kills build a streak.
4. Pick one of three perks between waves. Each new wave restores up to 20 HP, refills the loaded ammo of every weapon and adds reserve ammo. Active perks appear on the pause screen.
5. Defeat the Manager at the motel or the Usher at the drive-in and clear the rest of the wave. Choose **Go Endless** to keep your upgrades and carry on. Another boss arrives every six waves.

The high score, map, starter and settings are stored in your browser when local storage is available. Closing or reloading the page ends the current run. Copying the file to a new location or using another browser may give you a separate high score.

## Controls

| Action | Keyboard and mouse | Standard controller |
| --- | --- | --- |
| Move and look | W A S D and mouse | Left and right sticks |
| Fire and aim | Hold left and right mouse buttons | RT and LT |
| Sprint | Shift | Hold B or click left stick while moving |
| Dash | Space | A |
| Reload | R | X |
| Cycle weapons | Wheel | LB and RB |
| Return to last weapon | Q or middle click | Y |
| Open Arsenal | Tab | D-pad up or down, or View |
| Pick a perk | Click or press 1, 2 or 3 | D-pad and A |
| Pause or resume | Esc or P | Start |
| Mute | M | Adjust volume in Settings |

In the Arsenal, use the arrow keys and Enter, or select a card and click **Equip Weapon**. The controller uses Xbox-style button names. Press a button to activate a standard-mapped controller. Use A to select and B to go back. A click or keypress may be needed to enable sound.

On a touchscreen, play in landscape. Drag the left stick to move, push it to the edge to sprint, and swipe the right side to look. Hold the large crosshair button to fire and drag it to adjust your aim. Tap the focus button to toggle zoom. Aim assist for touch and controllers can be changed in Settings.

## Arsenal

| Key | Weapon | In-game effect |
| --- | --- | --- |
| 1 | Rattler | Steady automatic fire |
| 2 | High Ace | Unlimited reserve and triple headshot damage |
| 3 | Roadkill | Wide spread with knockback |
| 4 | Hornet | Rapid fire and faster movement |
| 5 | Trident | Three-shot burst with double damage on the third hit |
| 6 | Deadeye | Scope and a beam that pierces a line of enemies |
| 7 | Cyclone | Spins up as you hold fire |
| 8 | Live Wire | Chain lightning that jumps to four additional targets |
| 9 | Cold Snap | Slows a group for three seconds |
| 0 | Sunburn | A short cone of fire with lingering damage |
| − | Starfall | Explosive plasma orbs |
| = | Ricochet | Piercing discs that bounce twice |

## Troubleshooting

- If the browser prevents mouse capture, hold a mouse button and drag to turn. The arrow keys also turn, F fires, and Z aims. Press Esc to release captured input.
- If movement feels uneven, try **Settings → Graphics → Performance**. Check browser hardware acceleration if WebGL is unavailable.
- Camera motion and blood effects have separate switches. The game contains horror artwork and bright flashes.

## Source and tests

The source uses TypeScript, Three.js and Web Audio. Files in `src/` contain the fixed-step game simulation, arenas, animation, rendering, controls and UI. The [artwork notes](art/README.md) include the original image files and exact prompts. The bundled HTML includes the Three.js and font licenses.

For development, use Node.js 22 and run `npm ci`. The following commands are optional for players.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve the development version at `http://127.0.0.1:4173/`. Refresh to rebuild. |
| `npm run build` | Type-check and rebuild the portable HTML file. |
| `npm test` | Test gameplay, weapons, enemy behavior, traversal and campaign progression. |
| `npm run balance -- 4` | Run four simulations per map, play style and difficulty. |
| `npm run test:e2e -- --chrome` | Check menus, gameplay, weapon selection, defeat and retry using installed Chrome. |
| `npm run test:e2e -- --production --chrome` | Run a renamed copy of the release file from an empty temporary folder. |
| `npm run test:e2e -- --survival --chrome` | Play both campaigns with scripted controls, then enter endless mode. |

Additional browser checks use one of `--shortcuts`, `--controller`, `--mobile`, `--stability` or `--visual` alongside `--chrome`. For Playwright's WebKit engine, install it with `npx playwright install webkit` and use `--webkit` in place of `--chrome`. Browser tests block external HTTP requests. Controller and touchscreen tests use emulation. The preview uses scripted inputs and the game's own graphics and sound.

# Wrecked

![Title screen: a wrecked ship at dawn](docs/title.jpg)

A single-player 3D action RPG that runs in the browser.

A storm wrecks your ship and leaves you on an island full of magic. Lift the sword, choose a power or skip it for later, and level up through the System. At level 10 a dying survivor hands you his book, and the gate opens to fifty cursed floors. The Drowned King waits on the last one, and behind him is the ship home.

| | |
| --- | --- |
| ![Five banners, one for each power](docs/powers.jpg) | ![The hero on the jungle path](docs/island.jpg) |
| ![A wall of fire on an ember floor](docs/floor.jpg) | ![The Drowned King on floor 50](docs/king.jpg) |

Everything you see and hear is made in code: no image, model or sound files. It uses Three.js and plain JavaScript.

## Run it

No build step. Serve the folder and open it:

    python3 -m http.server 8000

Then go to http://localhost:8000. Three.js and the fonts load from a CDN, so you need to be online the first time.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Click or J (hold to keep swinging) | Strike |
| Space | Dodge |
| V | Jump |
| Q, E, R, T, G, X | Magic (R wakes at level 5, T at 8, G at 15, X at 25) |
| Z | Swap between two jobs, from level 10 |
| F | Interact |
| C, K, I, B | Status, powers, gear, book |
| Drag, mouse wheel | Look around, zoom |
| P or Esc | Pause and settings |
| M | Sound on or off |

Phones get an on-screen stick and buttons, and a standard controller works too. Progress saves in your browser, and the pause screen can turn it into a code to carry to another device.

## Jobs

Flame, Frost, Storm, Shadow and Nature each have five skills and one gift that is always on. The longer you wait to choose, the stronger the job. At level 10 you may take a second one. There is also a reward for reaching level 10 without choosing at all.

## Things to find

- Rings, charms and sword stones in three rarities, and one relic from every warden
- Crates on the shore, three old beacons, and Barnacle Jack
- Floors that ask for more than a fight: hold out, break the seals, catch the Magpie, or rest and take a blessing
- Five lost pages of the survivor's book
- Hard mode, and an endless climb past floor 50

## Code

| File | What it holds |
| --- | --- |
| `js/data.js` | Story text, powers, curses, save data, formulas |
| `js/scene.js`, `js/island.js` | Renderer, automatic quality, sky, island |
| `js/ships.js`, `js/sword.js`, `js/gate.js`, `js/tower.js` | Ships, sword and shrine, gate, fifty floors |
| `js/people.js`, `js/monsters.js`, `js/bosses.js`, `js/mobai.js` | Hero, monsters, bosses, monster behaviour |
| `js/loot.js`, `js/quests.js` | Gear, island errands, special floors, hints |
| `js/combat.js`, `js/skills.js`, `js/fx.js` | Movement, physics, fighting, skills and jobs, effects |
| `js/ui.js`, `js/menu.js`, `js/audio.js`, `js/game.js` | Windows, pause and settings, generated sound and music, main loop |

## Test

`tests/playthrough.py` plays the whole game with a bot. The note at the top says how to run it. Use `--checks` for the short tests only. GitHub runs it on every push.

The code is formatted with Prettier, using the settings in `.prettierrc`.

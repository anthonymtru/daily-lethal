# Daily lethal

A daily puzzle game for the Riftbound trading card game. Each day shows one board with both hands face up, and you have five attempts to find the line that wins this turn.

**Website: <https://anthonymtru.github.io/daily-lethal/>**

Play it free in your browser, on a phone or a computer. There's nothing to install and no account. Or go [straight to today's puzzle](https://anthonymtru.github.io/daily-lethal/app/index.html).

[![The game board, with the opponent answering from a hidden card](docs/chain.jpg)](https://anthonymtru.github.io/daily-lethal/)

- 132 daily puzzles and 9 practice puzzles, using cards from every released main set
- The opponent can answer with hidden cards, and with cards in hand if they kept Energy ready
- Showdowns and the chain resolve step by step, with an arrow to whatever each card chose
- Hints, an archive, streaks and shareable results, all saved in the browser only

## Run it yourself

There is nothing to install or build. On Windows, start the small local server from this folder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File dev/serve.ps1
```

Then open <http://localhost:8123/app/index.html>. Any other static file server works too.

## What's where

| Path | What it holds |
|---|---|
| `app/index.html`, `app/style.css`, `app/app.js` | The page, its look, and the board and controls |
| `app/engine.js` | The rules, and the solver that proves a puzzle can be won |
| `app/fx.js`, `app/fx2.js` | What each card does, in a short notation explained at the top of `fx.js` |
| `app/cards.js`, `app/cards2.js` | Card, legend and battlefield data, and the ban list |
| `app/puzzles.js` | The puzzles, one per line, with the format explained at the top |
| `app/images.js`, `app/img/`, `app/pack/` | Card pictures. `pack/` holds the ones puzzles use, bundled six to a file |
| `index.html`, `docs/` | The web page that introduces the game, and its screenshots |
| `dev/` | The local server, tests and puzzle generator |

If you replace a picture in `app/img/`, replace its line in `app/pack/` as well: the bundled copy is the one shown.

## Test it

With the server running, open these pages:

- <http://localhost:8123/dev/test.html> runs the rules tests and a batch of random games
- <http://localhost:8123/dev/check.html> proves every puzzle has a forced win that needs no lucky draw or rune
- `node dev/run.mjs test` runs these and the click tests without a screen (Node 22 and Chrome)

Check any new puzzle there before adding it to the list.

## Legal

Daily lethal was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.

The card pictures, card text and symbols belong to Riot Games.

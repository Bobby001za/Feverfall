# Feverfall

A 3D card and board game for 2 to 4 players, played in the browser. You fell asleep, and so did everyone else. Only one of you gets to use the door out.

**Play it:** https://bobby001za.github.io/Feverfall/

[![Feverfall: click to play](banner.jpg)](https://bobby001za.github.io/Feverfall/)

## How it plays

Everyone shares one big dream: a land of hills, forests, rivers and mountains that is new every game. Your king sits at its edge.

1. **Roll** two 20-sided dice. The total is all the mana you can spend this turn.
2. **Answer** what is coming for you: defend it, move away, strike back or ignore it.
3. **Play and move.** Play as many cards as the roll pays for. Drag a card onto the map to play it: free land beside yours is taken at once, and an attack can go on any enemy space. Spare mana can send troops out of your capital: 2 mana takes one free space within 2 steps of it. Strongholds stand beside your land and take the free land around them. Armies walk 2 spaces, and free land they cross becomes yours.
4. **End your turn.** Attacks on you land now. Mana you did not spend goes to your capital.

**Attacks wait in a queue** until their victim has had a turn. An attack is worth the mana on its card, and a defence must be worth the same or more to stop it. Defences on a space add up, and so do attacks.

**Counters.** Every attack is one of five kinds: sky, ghost, fire, ground or magic. Each kind has two defend cards that block double against it, such as Harpoon Harry against balloons or the Ghost Vacuum against ghosts.

**Capitals** can only be attacked by a player who holds a space beside them. They have walls of 5. Every turn an attack reaches them they crack by 1, and every 10 unspent mana mends or raises them by 1. What gets past the walls hurts the king, by 6 a turn at most, and whoever beats a king takes everything they held. If nobody has won when dawn comes after round 12, whoever holds the most land wakes up.

**Storms** cost 11 to 18 and hit the land around the spot too. The ground stays broken until the game ends, and the worst storms leave **dead land**: nobody can own it again, but armies can still fight on it.

At the end of every round everyone draws 4 cards.

The **simple** game, which is the default, has 36 cards and a small hand. The **full** game has all 66 cards, fever powers, quests, and strange dream events from round 3. There are 4 heroes, each with a power of their own.

## Ways to play

- **Against bots**, on your own.
- **Online**, with friends. One person hosts and shares a 5-letter code or a link.

The host's browser runs the game, so the host must keep the page open. Players connect directly to each other, and some strict school, office or mobile networks block that.

## Run it on your computer

You need Node.js. There is nothing to install or build.

    npm start        # then open http://localhost:4180
    npm test         # checks the rules, including thousands of bot games
    npm run balance  # win rates by seat and hero
    node tests/playtest.mjs  # how games unfold: attacks stopped, lead changes, comebacks

## What is inside

| Folder | What it holds |
| --- | --- |
| `js/engine.js` | The rules, with no graphics or network |
| `js/data.js` | Every card, hero, quest and event |
| `js/world.js`, `js/fx.js` | The 3D board and the card effects |
| `js/net.js`, `js/table.js` | Online play and the host's table |
| `blender/` | Python scripts that build every model and card picture in Blender |

## Credits

Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com) (both MIT), and the Grenze fonts (SIL Open Font License). All characters, models and card art were made for this game.

## Tutorial

New players can press **Tutorial** on the first screen. It is a real game against a bot, with a coach who points at what to do. You can play each step yourself or let the coach play it for you. The lesson lives in `js/lesson.js`.

## Sound

Every song and effect was made with code in this repository, so there is nothing to license. `sound/synth.mjs` holds the instruments, `sound/music.mjs` the seven pieces (each in two versions) and two endings, `sound/effects.mjs` the 91 effect recordings, and `sound/encode.mjs` turns them into mp3 files. The music follows the game: calm, under attack, the last rounds. Music and sounds can be switched off separately in the menu.

# Feverfall

A 3D card and board game for 2 to 4 players, played in the browser. You fell asleep, and so did everyone else. Only one of you gets to use the door out.

**Play it:** https://bobby001za.github.io/Feverfall/

![Feverfall](banner.jpg)

## How it plays

Everyone shares one big dream: a land of hills, forests, rivers and mountains that is new every game. Your king sits at its edge.

1. **Roll** two 20-sided dice. The total is your mana for the turn.
2. **Move** your armies up to 2 spaces. Free land they cross becomes yours. Enemy land is a fight, and the stronger side wins.
3. **Play** as many cards as your mana allows. Defend cards cost 1 to 5, armies and spells cost up to 10, storms cost 11 to 18.
4. **End your turn.**

Mountains block the way, so the passes between them matter. Armies on hills defend better. Every king has a **safe zone** that stays shut until round 4, and after that opens only to somebody who holds more land than that king. Beat a king and you take everything they held. If nobody has won when dawn comes after round 12, whoever holds the most land wakes up.

**Storms** strike a spot you name, but only when that player's next turn ends, so they can defend it, move away or ignore it. The ground stays broken until the game ends, and the worst storms leave **dead land**: nobody can own it again, but armies can still fight on it.

There are 42 cards, 4 heroes with their own powers, quests, and strange dream events from round 3.

## Ways to play

- **Against bots**, on your own.
- **Online**, with friends. One person hosts and shares a 5-letter code or a link.

The host's browser runs the game, so the host must keep the page open. Players connect directly to each other, and some strict school, office or mobile networks block that.

## Run it on your computer

You need Node.js. There is nothing to install or build.

    npm start        # then open http://localhost:4180
    npm test         # checks the rules, including thousands of bot games
    npm run balance  # win rates by seat and hero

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

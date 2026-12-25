# Feverfall

A 3D card and board game for 2 to 4 players, played in the browser. You fell asleep, and so did everyone else. Only one of you gets to use the door out.

**Play it:** https://bobby001za.github.io/Feverfall/

![Feverfall](banner.jpg)

## How it plays

1. **Roll** two 20-sided dice. The total is your mana for the turn.
2. **Play** as many cards as your mana allows. Defend cards cost 1 to 5, armies and spells cost up to 10.
3. **End your turn.** Armies you sent strike at the start of your next turn, so everyone gets a chance to defend.

Knock down every other Keep to win. A Keep is safe until one of its owner's lands (Farm, War Camp or Moonwell) has fallen.

There are 36 cards, 4 heroes with their own powers, quests, and strange dream events from round 3.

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

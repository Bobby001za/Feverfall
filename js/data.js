// Every card, hero, quest and fever event in the game. Change numbers here and the whole game follows.
export const RULES = { king: 18, hand: 6, handMax: 9, draw: 3, mercy: 8, redream: 2, feverMax: 12, dawn: 12, siege: 4, turnSeconds: 120, defs: 3, move: 2, hill: 2, most: 20, door: 3 };

// Special spaces on the board. Whoever holds one gets the perk every turn.
export const LANDS = {
  door: { name: 'Dream Door', perk: 'Counts as 3 spaces', short: '3 spaces' },
  well: { name: 'Moonwell', perk: '+3 mana on every roll', short: '+3 mana' },
  farm: { name: 'Farm', perk: 'Draw 1 extra card each turn', short: '+1 card' },
  camp: { name: 'War Camp', perk: 'Your new armies get +1 strength', short: '+1 army' },
};
// n = how many spaces from the middle to the edge. head = extra strength for the first army of seats that need it.
export const BOARDS = { 2: { n: 5, head: [0, 1] }, 3: { n: 6, head: [1, 0, 3] }, 4: { n: 6, head: [1, 0, 1, 3] } };

// target: own = a space you hold, deploy = a space you hold or a free one next to it, free = a free space next to yours,
//         mend = one of your armies or your king, foe = an enemy space with something on it, army = an enemy army, player, none
// def:  wall = soaks up damage, tower = hits every army that attacks, uses = how many armies it can hit
// army: str = strength. move = spaces a turn. fly ignores walls. ghost ignores towers. tough halves towers. siege doubles against walls and ignores safe zones.
export const CARDS = {
  // ---- defend, 1 to 5 mana
  inferno:   { n: 'Inferno Tower', t: 'defend', c: 5, target: 'own', def: { tower: 5, uses: 3 }, x: 'Burns every army that attacks this space for 5. Lasts 3 armies.', f: 'It has a mouth. Do not ask what it eats.', q: 3 },
  frostbell: { n: 'Frostbell Tower', t: 'defend', c: 4, target: 'own', def: { tower: 3, uses: 2, chill: 1 }, x: 'Hits attackers for 3 and freezes the survivors for a turn. Lasts 2 armies.', f: 'Ding. You are a snowman now.', q: 3 },
  wall:      { n: 'Grumpy Wall', t: 'defend', c: 2, target: 'own', def: { wall: 6 }, x: 'Soaks up 6 damage.', f: 'Wall does not like you either.', q: 4 },
  bramble:   { n: 'Bramble Hedge', t: 'defend', c: 1, target: 'own', def: { wall: 2, tower: 1, uses: 9 }, x: 'Soaks up 2 damage and pricks each army for 1.', f: 'Hugs are available. Regret is included.', q: 3 },
  guard:     { n: 'Sir Dents-a-Lot', t: 'defend', c: 3, target: 'own', def: { wall: 3, tower: 3, uses: 2 }, x: 'Hits 2 armies for 3 and soaks up 3 damage.', f: 'Nine hundred battles. Zero wins. Still here.', q: 3 },
  gargoyle:  { n: 'Gargoyle Watch', t: 'defend', c: 3, target: 'own', def: { spellproof: 1, tower: 2, uses: 2 }, x: 'Eats the next spell cast here. Hits 2 armies for 2.', f: 'He naps with one eye open. Both are rocks.', q: 2 },
  ward:      { n: 'Moon Ward', t: 'defend', c: 5, target: 'own', def: { ward: 1 }, x: 'The next attack here, of any size, does nothing.', f: 'A small piece of moon that owes you a favour.', q: 2 },
  golem:     { n: 'Old Mossy', t: 'defend', c: 5, target: 'own', def: { wall: 8, tower: 2, uses: 2 }, x: 'Soaks up 8 damage and hits 2 armies for 2.', f: 'He was a hill until someone said please.', q: 2 },
  mirror:    { n: 'Mirror of Nope', t: 'defend', c: 5, target: 'own', def: { mirror: 1 }, x: 'The next attack here is thrown back. An army loses half its strength.', f: 'Nope, says the mirror. You.', q: 2 },
  scarecrow: { n: 'Pumpkin Pete', t: 'defend', c: 1, target: 'own', def: { tower: 4, uses: 1 }, x: 'Scares 4 strength out of the next army.', f: 'His smile was carved by someone in a hurry.', q: 3 },
  sprites:   { n: 'Mending Sprites', t: 'defend', c: 2, target: 'mend', heal: 5, boost: 3, x: 'Give one army +3 strength, or heal your king by 5.', f: 'They fix things by humming at them.', q: 3 },
  rebuild:   { n: 'Squatters', t: 'defend', c: 3, target: 'free', settle: 3, x: 'Claim a free space next to yours, and 2 more beside it.', f: 'They brought a tent, a goat and a very firm attitude.', q: 3 },

  // ---- armies, up to 10 mana: they claim the space they land on, then march two spaces every turn
  bats:      { n: 'Bat Swarm', t: 'army', c: 2, target: 'deploy', army: { str: 3, fly: 1, move: 3, model: 'bat', count: 4 }, x: 'Army of 3. Flies 3 spaces, over walls and mountains.', f: 'They only want to be included.', q: 3 },
  goblins:   { n: 'Goblin Pickpockets', t: 'army', c: 3, target: 'deploy', army: { str: 4, steal: 1, model: 'goblin', count: 3 }, x: 'Army of 4. Steals a card when it takes a space.', f: 'Finders keepers. Keepers runners.', q: 3 },
  gloop:     { n: 'Gloop Troop', t: 'army', c: 3, target: 'deploy', army: { str: 4, split: 1, model: 'gloop', count: 3 }, x: 'Army of 4. If it dies attacking, 2 strength crawls home.', f: 'You cannot defeat a feeling.', q: 3 },
  skeletons: { n: 'Skeleton Army', t: 'army', c: 4, target: 'deploy', army: { str: 7, model: 'skeleton', count: 5 }, x: 'Army of 7.', f: 'Dead tired. Still on time.', q: 4 },
  choir:     { n: 'The Hollow Choir', t: 'army', c: 5, target: 'deploy', army: { str: 6, ghost: 1, model: 'choir', count: 4 }, x: 'Army of 6. Towers cannot touch them.', f: 'They hum the song you forgot on waking.', q: 3 },
  rider:     { n: 'The Black Rider', t: 'army', c: 6, target: 'deploy', army: { str: 7, rush: 1, move: 3, model: 'rider', count: 1 }, x: 'Army of 7. Moves 3 spaces, and can move the turn he arrives.', f: 'He was already behind you.', q: 3 },
  catapult:  { n: 'Old Bessie', t: 'army', c: 6, target: 'deploy', army: { str: 7, siege: 1, model: 'catapult', count: 1 }, x: 'Army of 7. Double damage to walls. Can attack a safe zone any time.', f: 'She only knows one trick. It is a rock.', q: 3 },
  dread:     { n: 'Dread Knights', t: 'army', c: 7, target: 'deploy', army: { str: 11, model: 'dread', count: 2 }, x: 'Army of 11.', f: 'Their armour is empty. So is their calendar.', q: 3 },
  treant:    { n: 'Grumbleroot', t: 'army', c: 8, target: 'deploy', army: { str: 12, tough: 1, model: 'treant', count: 1 }, x: 'Army of 12. Towers do half damage to it.', f: 'Someone carved a heart in him. He wants a word.', q: 2 },
  dragon:    { n: 'Gorgomunda', t: 'army', c: 10, target: 'deploy', army: { str: 14, fly: 1, move: 3, model: 'dragon', count: 1 }, x: 'Army of 14. Flies 3 spaces, over walls and mountains.', f: 'The biggest thing in the dream, and she is ticklish.', q: 2 },

  watch:     { n: 'Night Watch', t: 'army', c: 0, target: 'deploy', army: { str: 4, model: 'guard', count: 2 }, x: 'Army of 4. You start with one.', f: 'They were told it would be a quiet night.', q: 0 },

  // ---- spells, up to 10 mana: they strike at once
  firebolt:  { n: 'Rude Fireball', t: 'spell', c: 2, target: 'foe', spell: { dmg: 3 }, x: 'Deal 3 damage to an army or an open king.', f: 'It yells the whole way there.', q: 4 },
  spores:    { n: 'Bad Mushrooms', t: 'spell', c: 3, target: 'foe', spell: { burn: 2, turns: 3 }, x: 'Poison a space: 2 damage a turn for 3 turns.', f: 'One side makes you larger. All sides make you sorry.', q: 3 },
  ravens:    { n: 'Raven Storm', t: 'spell', c: 4, target: 'player', spell: { all: 2 }, x: 'Deal 2 damage to every army one enemy has in the open.', f: 'They remember every face. Especially yours.', q: 3 },
  rust:      { n: 'Curse of Rust', t: 'spell', c: 3, target: 'foe', spell: { rust: 1, dmg: 1 }, x: 'Break every defence on a space, then deal 1.', f: 'Everything new is only waiting.', q: 3 },
  lightning: { n: 'Sky Tantrum', t: 'spell', c: 5, target: 'foe', spell: { dmg: 5, pierce: 1 }, x: 'Deal 5 damage. Ignores walls.', f: 'The clouds had a bad day.', q: 3 },
  siphon:    { n: 'Soul Sip', t: 'spell', c: 6, target: 'foe', spell: { dmg: 5, drain: 4 }, x: 'Deal 5 damage and heal your king by 4.', f: 'Notes of cherry, smoke and regret.', q: 2 },
  skysword:  { n: 'Sword of the Sky', t: 'spell', c: 7, target: 'foe', spell: { dmg: 9 }, x: 'Deal 9 damage.', f: 'Somebody up there dropped it. Somebody up there is sorry.', q: 3 },
  meteor:    { n: 'Furious Meteor', t: 'spell', c: 9, target: 'foe', spell: { dmg: 10, scorch: 1 }, x: 'Deal 10 damage. If nobody is left standing, the space becomes dead land.', f: 'It has been angry since the dinosaurs.', q: 2 },

  // ---- storms, 11 to 18 mana: you name the spot, the land itself does the rest. They land when the victim's next turn ends,
  // so the victim can defend, run or ignore it. dmg = the spot, wide = every space around it, whoever stands there
  longwinter:{ n: 'The Long Winter', t: 'storm', c: 11, target: 'storm', storm: { dmg: 7, wide: 3, chill: 1 }, x: '7 damage to a spot, 3 around it. Every army left standing is frozen for a turn.', f: 'It was only meant to be a short one.', q: 2 },
  skycrack:  { n: 'The Sky Cracks', t: 'storm', c: 12, target: 'storm', storm: { dmg: 15 }, x: 'Lightning strikes one spot for 15 damage.', f: 'Something on the other side was knocking.', q: 3 },
  wildfire:  { n: 'Walking Fire', t: 'storm', c: 12, target: 'storm', storm: { dmg: 9, wide: 3, burn: 2, turns: 2, dead: 1 }, x: '9 damage to a spot, 3 around it. The spot burns on for 2 turns, and becomes dead land.', f: 'It learned to walk. Nobody will say who taught it.', q: 2 },
  quake:     { n: 'The Ground Yawns', t: 'storm', c: 14, target: 'storm', storm: { dmg: 11, wide: 5, dead: 1 }, x: 'An earthquake: 11 damage to a spot, 5 around it. The spot becomes dead land.', f: 'Even the ground is tired of this war.', q: 2 },
  starflood: { n: 'Star Flood', t: 'storm', c: 15, target: 'storm', storm: { dmg: 10, wide: 4, wash: 1 }, x: '10 damage to a spot, 4 around it. Enemy land with nobody and nothing left on it is washed free.', f: 'Bring a boat. Bring a very quiet boat.', q: 2 },
  moonfall:  { n: 'Moonfall', t: 'storm', c: 18, target: 'storm', storm: { dmg: 20, wide: 6, dead: 1 }, x: 'The moon itself: 20 damage to a spot, 6 around it. The spot becomes dead land.', f: 'She got tired of watching.', q: 1 },

  // ---- dreams, 0 to 4 mana: tricks that bend the rules
  tea:       { n: 'Moon Tea', t: 'dream', c: 0, target: 'none', dream: { mana: 4 }, x: 'Gain 4 mana this turn.', f: 'Steep for one century.', q: 3 },
  page:      { n: 'Forbidden Page', t: 'dream', c: 2, target: 'none', dream: { draw: 3 }, x: 'Draw 3 cards.', f: 'The book blinks first. Usually.', q: 3 },
  crow:      { n: 'Pickpocket Crow', t: 'dream', c: 2, target: 'player', dream: { steal: 1 }, x: 'Steal a random card from an enemy.', f: 'Shiny is a legal argument.', q: 2 },
  horn:      { n: 'Battle Horn', t: 'dream', c: 4, target: 'none', dream: { rally: 2 }, x: 'Every army you have gets +2 strength.', f: 'It plays one note. The note is GO.', q: 2 },
  hiccup:    { n: 'Time Hiccup', t: 'dream', c: 3, target: 'player', dream: { delay: 1 }, x: 'One enemy cannot move their armies next turn.', f: 'Excuse me, said Tuesday.', q: 2 },
  banish:    { n: 'Back to Bed', t: 'dream', c: 4, target: 'army', dream: { banish: 1 }, x: 'Send one enemy army back to its own safe zone.', f: 'The door was never there. Now they are not either.', q: 2 },
};

export const TYPES = {
  defend: { name: 'Defend', icon: 'shield' }, army: { name: 'Army', icon: 'sword' }, spell: { name: 'Spell', icon: 'bolt' }, storm: { name: 'Storm', icon: 'storm' }, dream: { name: 'Dream', icon: 'moon' },
};

export const HEROES = {
  knight:  { n: 'Sir Halden', cls: 'Moonlit Knight', realm: 'Moonveil Castle', col: '#4a9dff', keep: 'keep_moon', model: 'hero_knight',
    perk: 'Defend cards cost 1 less mana.', ult: 'Oath of the Dented Shield', ultx: 'Every space with your army on it, and your castle, gains a wall of 5.', ultTarget: 'none',
    say: 'I lay down under a tree for one minute. One! Now the moon is looking at me.' },
  wizard:  { n: 'Mumblewick', cls: 'Hedge Wizard', realm: 'Hollowroot Tree', col: '#8be04e', keep: 'keep_root', model: 'hero_wizard',
    perk: 'Spells cost 1 less mana.', ult: 'Moonfall', ultx: 'Deal 4 damage to every army one enemy has in the open.', ultTarget: 'player',
    say: 'I have been asleep for ninety years and I would like my hat back. Oh. It is on.' },
  scholar: { n: 'Wren Ashdown', cls: 'Night Scholar', realm: 'Ravenhall Academy', col: '#ff9a4d', keep: 'keep_raven', model: 'hero_scholar',
    perk: '+1 mana on every roll. Drawing extra cards costs 1 mana, not 2.', ult: 'The Unreadable Chapter', ultx: 'Draw 4 cards and gain 8 mana.', ultTarget: 'none',
    say: 'I fell asleep on page nine. I think page nine fell asleep on me.' },
  hollow:  { n: 'The Hollow King', cls: 'Choir Master', realm: 'Emberhollow Stones', col: '#b98bff', keep: 'keep_ember', model: 'hero_hollow',
    perk: 'Your new armies get +1 strength.', ult: 'Procession of the Hollow', ultx: 'Raise a ghost army of 5 on up to 3 of your empty spaces.', ultTarget: 'none',
    say: 'This is not my nightmare. I had the paperwork. Mine has better lighting.' },
};

export const QUESTS = {
  build:  { x: 'Place 3 defend cards', goal: 3 }, march: { x: 'Play 3 army cards', goal: 3 }, cast: { x: 'Cast 3 spells or storms', goal: 3 },
  take:   { x: 'Take 3 enemy spaces', goal: 3 }, claim: { x: 'Claim 8 free spaces', goal: 8 }, hold: { x: 'Stop 2 attacks or storms', goal: 2 },
  flurry: { x: 'Play 4 cards in one turn', goal: 4 }, dream: { x: 'Play 2 dream cards', goal: 2 },
};

export const EVENTS = {
  bloodmoon: { n: 'Blood Moon', x: 'Attacking armies get +2 strength this round.', sky: 'red' },
  tide:      { n: 'Mana Tide', x: 'Everyone gets +5 mana this round.', sky: 'cyan' },
  harvest:   { n: 'Feeding Moon', x: 'Every army grows by 1.', sky: 'gold' },
  fog:       { n: 'Sleepy Fog', x: 'Towers do half damage this round.', sky: 'grey' },
  starfall:  { n: 'Starfall', x: 'A star hits everyone\'s strongest army for 3.', sky: 'blue' },
  laugh:     { n: 'The Laughing Wind', x: 'Everyone draws a card.', sky: 'pink' },
  calm:      { n: 'A Quiet Minute', x: 'Nothing happens. That is worse, somehow.', sky: 'violet' },
};

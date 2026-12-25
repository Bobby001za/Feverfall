// Every card, hero, quest and fever event in the game. Change numbers here and the whole game follows.
export const RULES = { king: 14, lock: 5, floor: 1, crack: 1, gash: 6, bank: 10, hand: 6, handMax: 10, draw: 4, redream: 2, feverMax: 12, dawn: 12, turnSeconds: 120, defs: 4, move: 2, hill: 2, most: 20, door: 3, troops: 2, march: 2 }; // troops = mana for each space the capital troops take, march = how many steps from the capital they go

// The simple game: fewer cards, a smaller hand, and no fever, quests or strange events.
export const EASY = { hand: 4, handMax: 7, cards: 'watchtower stronghold citadel wall guard golem sprites rebuild kitetree harpoon lantern frog raincloud banana mousetrap cat bats goblins skeletons mimic moles dread treant duck dragon firebolt planes lightning balloon ghoststrike skysword train meteor quake parade moonfall'.split(' ') };

// Special spaces on the board. Whoever holds one gets the perk every turn.
export const LANDS = {
  door: { name: 'Dream Door', perk: 'Counts as 3 spaces', short: '3 spaces' },
  well: { name: 'Moonwell', perk: 'Roll one more die and keep the best two', short: '+1 die' },
  farm: { name: 'Farm', perk: '1 extra card at the end of every round', short: '+1 card' },
  camp: { name: 'War Camp', perk: 'Your army cards get +1', short: '+1 army' },
};
// n = how many spaces from the middle to the edge. head = extra strength for the first army of seats that need it.
export const BOARDS = { 2: { n: 5, head: [0, 1] }, 3: { n: 6, head: [2, 0, 3] }, 4: { n: 6, head: [2, 0, 1, 4] } };

// Every attack is one of five kinds. A counter card blocks double against its own kind.
export const KINDS = { sky: { n: 'Sky', icon: 'sky' }, ghost: { n: 'Ghost', icon: 'ghost' }, fire: { n: 'Fire', icon: 'flame' }, ground: { n: 'Ground', icon: 'ground' }, magic: { n: 'Magic', icon: 'star' } };
// One number decides every fight: mana. An attack is worth the mana printed on its card, and a defence must be worth the same or more to stop it.
// target: own = a space you hold, fort = a space you hold or a free one next to it (grab = how many free spaces around it are taken too), deploy = your own or a free space, or an attack on any enemy space, free = a free space next to yours,
//         mend = one of your armies or your king, foe = any enemy space, storm = any enemy space, army = an enemy army, player, none
// def (only counts when the defence held): grow = whole again every round, keep = nothing wears down, back = strikes the attacker's nearest army, chill = freezes it, jar = mana for the capital
//      vs = blocks double against that kind of attack
// army: move = spaces a turn, fly = over mountains, siege = ignores the locked defence of a capital, tough = loses only half
//       loot = cards it draws when it takes a space, dig = cracks a capital's walls 1 more, scorch = breaks the defences around a space it takes, stomp = attacks around a space it takes
// spell and storm: raise = a ghost army of yours stands up where it got through
export const CARDS = {
  // ---- defend, 1 to 5 mana: each one blocks as much as it costs
  inferno:   { n: 'Inferno Tower', t: 'defend', c: 5, target: 'own', def: { wall: 5, back: 3 }, x: 'Blocks 5. If your defence holds, it burns the attacker\'s nearest army for 3.', f: 'It has a mouth. Do not ask what it eats.', q: 2 },
  frostbell: { n: 'Frostbell Tower', t: 'defend', c: 4, target: 'own', def: { wall: 4, chill: 1 }, x: 'Blocks 4. If your defence holds, the attacker\'s nearest army is frozen for a turn.', f: 'Ding. You are a snowman now.', q: 2 },
  wall:      { n: 'Grumpy Wall', t: 'defend', c: 2, target: 'own', def: { wall: 2 }, x: 'Blocks 2.', f: 'Wall does not like you either.', q: 3 },
  bramble:   { n: 'Bramble Hedge', t: 'defend', c: 1, target: 'own', def: { wall: 1, grow: 1 }, x: 'Blocks 1. Grows back every round.', f: 'Hugs are available. Regret is included.', q: 2 },
  guard:     { n: 'Sir Dents-a-Lot', t: 'defend', c: 3, target: 'own', def: { wall: 3, draw: 1 }, x: 'Blocks 3. If your defence holds, draw a card.', f: 'Nine hundred battles. Zero wins. Still here.', q: 2 },
  gargoyle:  { n: 'Gargoyle Watch', t: 'defend', c: 3, target: 'own', def: { wall: 3, heal: 3 }, x: 'Blocks 3. If your defence holds, your king heals 3.', f: 'He naps with one eye open. Both are rocks.', q: 2 },
  ward:      { n: 'Moon Ward', t: 'defend', c: 5, target: 'own', def: { wall: 5, keep: 1 }, x: 'Blocks 5. While it stands, attacks here do not add up.', f: 'A small piece of moon that owes you a favour.', q: 2 },
  golem:     { n: 'Old Mossy', t: 'defend', c: 5, target: 'own', def: { wall: 5, grow: 1 }, x: 'Blocks 5. Grows back every round.', f: 'He was a hill until someone said please.', q: 2 },
  mirror:    { n: 'Mirror of Nope', t: 'defend', c: 5, target: 'own', def: { wall: 5, back: 99 }, x: 'Blocks 5. If your defence holds, the attack flies back at the attacker\'s nearest army.', f: 'Nope, says the mirror. You.', q: 2 },
  scarecrow: { n: 'Pumpkin Pete', t: 'defend', c: 1, target: 'own', def: { wall: 1, fever: 2 }, x: 'Blocks 1. If your defence holds, gain 2 fever.', f: 'His smile was carved by someone in a hurry.', q: 2 },
  sprites:   { n: 'Mending Sprites', t: 'defend', c: 2, target: 'mend', heal: 4, boost: 2, x: 'Give one army +2, or heal your king by 4.', f: 'They fix things by humming at them.', q: 2 },
  rebuild:   { n: 'Squatters', t: 'defend', c: 3, target: 'free', settle: 3, x: 'Claim a free space next to yours, and 2 more beside it.', f: 'They brought a tent, a goat and a very firm attitude.', q: 2 },

  // ---- strongholds: they stand on a space of yours or on free land beside it, and take free land around them at once
  watchtower: { n: 'Nosy Watchtower', t: 'defend', c: 5, target: 'fort', def: { wall: 3, grow: 1 }, grab: 3, x: 'Stronghold. Takes up to 3 free spaces around it. Blocks 3, whole again every round.', f: 'It saw what you did. It told everyone.', q: 2 },
  stronghold: { n: 'Stubborn Stronghold', t: 'defend', c: 8, target: 'fort', def: { wall: 5, grow: 1 }, grab: 6, x: 'Stronghold. Takes all free land around it. Blocks 5, whole again every round.', f: 'Asked to move once. Still thinking about it.', q: 2 },
  citadel:    { n: 'Citadel of Teeth', t: 'defend', c: 11, target: 'fort', def: { wall: 8, grow: 1 }, grab: 6, x: 'Stronghold. Takes all free land around it. Blocks 8, whole again every round.', f: 'Brushes twice a day. Flosses with knights.', q: 1 },

  // ---- counters: defend cards that block double against one kind of attack
  kitetree: { n: 'Kite-Eating Tree', t: 'defend', c: 2, target: 'own', def: { wall: 2, vs: 'sky' }, x: 'Blocks 2, or 4 against Sky.', f: 'It has eaten nine kites and one uncle.', q: 2 },
  harpoon: { n: 'Harpoon Harry', t: 'defend', c: 4, target: 'own', def: { wall: 4, vs: 'sky', draw: 1 }, x: 'Blocks 4, or 8 against Sky. If your defence holds, draw a card.', f: 'He has never once hit a fish.', q: 2 },
  lantern: { n: 'Grandma\'s Lantern', t: 'defend', c: 2, target: 'own', def: { wall: 2, vs: 'ghost' }, x: 'Blocks 2, or 4 against Ghost.', f: 'Ghosts hate it. It smells of soup and advice.', q: 2 },
  vacuum: { n: 'Ghost Vacuum', t: 'defend', c: 4, target: 'own', def: { wall: 4, vs: 'ghost', fever: 2 }, x: 'Blocks 4, or 8 against Ghost. If your defence holds, gain 2 fever.', f: 'Please do not empty the bag indoors.', q: 2 },
  frog: { n: 'Fire-Drinking Frog', t: 'defend', c: 2, target: 'own', def: { wall: 2, vs: 'fire' }, x: 'Blocks 2, or 4 against Fire.', f: 'He likes it spicy.', q: 2 },
  raincloud: { n: 'Rain Cloud on a Leash', t: 'defend', c: 4, target: 'own', def: { wall: 4, vs: 'fire', heal: 3 }, x: 'Blocks 4, or 8 against Fire. If your defence holds, your king heals 3.', f: 'Good boy. Sit. Rain.', q: 2 },
  banana: { n: 'Banana Peel', t: 'defend', c: 2, target: 'own', def: { wall: 2, vs: 'ground' }, x: 'Blocks 2, or 4 against Ground.', f: 'Ten thousand soldiers. One banana.', q: 2 },
  mousetrap: { n: 'Very Big Mousetrap', t: 'defend', c: 4, target: 'own', def: { wall: 4, vs: 'ground', back: 4 }, x: 'Blocks 4, or 8 against Ground. If your defence holds, it snaps their nearest army for 4.', f: 'The cheese is real. The regret is bigger.', q: 2 },
  cat: { n: 'Unimpressed Cat', t: 'defend', c: 2, target: 'own', def: { wall: 2, vs: 'magic' }, x: 'Blocks 2, or 4 against Magic.', f: 'You cast WHAT? She yawns.', q: 2 },
  rod: { n: 'Lightning Rod Larry', t: 'defend', c: 4, target: 'own', def: { wall: 4, vs: 'magic', jar: 3 }, x: 'Blocks 4, or 8 against Magic. If your defence holds, save 3 mana for your capital.', f: 'Hit him again. He says it tickles.', q: 2 },

  // ---- attack cards, up to 10 mana: free land is taken at once, enemy land when their next turn ends
  bats:      { n: 'Bat Swarm', t: 'army', k: 'sky', c: 2, target: 'deploy', army: { str: 2, fly: 1, move: 3, model: 'bat', count: 4 }, x: 'Attack 2. Flies 3 spaces, over mountains.', f: 'They only want to be included.', q: 2 },
  goblins:   { n: 'Goblin Pickpockets', t: 'army', k: 'ground', c: 3, target: 'deploy', army: { str: 3, steal: 1, model: 'goblin', count: 3 }, x: 'Attack 3. Steals a card when it takes a space.', f: 'Finders keepers. Keepers runners.', q: 2 },
  gloop:     { n: 'Gloop Troop', t: 'army', k: 'ground', c: 3, target: 'deploy', army: { str: 3, split: 1, model: 'gloop', count: 3 }, x: 'Attack 3. If it is stopped, 1 of it crawls home.', f: 'You cannot defeat a feeling.', q: 2 },
  skeletons: { n: 'Skeleton Army', t: 'army', k: 'ghost', c: 4, target: 'deploy', army: { str: 4, model: 'skeleton', count: 5 }, x: 'Attack 4.', f: 'Dead tired. Still on time.', q: 3 },
  choir:     { n: 'The Hollow Choir', t: 'army', k: 'ghost', c: 5, target: 'deploy', army: { str: 5, fly: 1, model: 'choir', count: 4 }, x: 'Attack 5. Floats over mountains.', f: 'They hum the song you forgot on waking.', q: 2 },
  rider:     { n: 'The Black Rider', t: 'army', k: 'ghost', c: 6, target: 'deploy', army: { str: 6, rush: 1, move: 3, model: 'rider', count: 1 }, x: 'Attack 6. Moves 3 spaces, and can move the turn he arrives.', f: 'He was already behind you.', q: 2 },
  catapult:  { n: 'Old Bessie', t: 'army', k: 'ground', c: 6, target: 'deploy', army: { str: 6, siege: 1, model: 'catapult', count: 1 }, x: 'Attack 6. Ignores the walls of a capital.', f: 'She only knows one trick. It is a rock.', q: 2 },
  dread:     { n: 'Dread Knights', t: 'army', k: 'ghost', c: 7, target: 'deploy', army: { str: 7, model: 'dread', count: 2 }, x: 'Attack 7.', f: 'Their armour is empty. So is their calendar.', q: 2 },
  treant:    { n: 'Grumbleroot', t: 'army', k: 'ground', c: 8, target: 'deploy', army: { str: 8, tough: 1, model: 'treant', count: 1 }, x: 'Attack 8. Loses only half when it breaks through.', f: 'Someone carved a heart in him. He wants a word.', q: 2 },
  dragon:    { n: 'Gorgomunda', t: 'army', k: 'fire', c: 10, target: 'deploy', army: { str: 10, fly: 1, move: 3, model: 'dragon', count: 1 }, x: 'Attack 10. Flies 3 spaces, over mountains.', f: 'The biggest thing in the dream, and she is ticklish.', q: 2 },
  mimic:     { n: 'Hungry Treasure', t: 'army', k: 'ground', c: 4, target: 'deploy', army: { str: 4, loot: 2, model: 'mimic', count: 1 }, x: 'Attack 4. Draw 2 cards when it takes a space.', f: 'Free gold! Free teeth!', q: 2 },
  moles:     { n: 'Drill Moles', t: 'army', k: 'ground', c: 5, target: 'deploy', army: { str: 5, dig: 1, model: 'mole', count: 3 }, x: 'Attack 5. Cracks the walls of a capital by 1 more.', f: 'They took a wrong turn at the moon.', q: 2 },
  worm:      { n: 'Lava Noodle', t: 'army', k: 'fire', c: 8, target: 'deploy', army: { str: 8, scorch: 1, model: 'worm', count: 1 }, x: 'Attack 8. When it takes a space, the defences around that space burn down.', f: 'Serve hot. It insists.', q: 2 },
  duck:      { n: 'The Enormous Duck', t: 'army', k: 'ground', c: 9, target: 'deploy', army: { str: 9, stomp: 2, model: 'duck', count: 1 }, x: 'Attack 9. When it takes a space, it attacks every enemy space around it for 2.', f: 'Quack, said the end of the world.', q: 2 },

  watch:     { n: 'Night Watch', t: 'army', k: 'ground', c: 0, target: 'deploy', army: { str: 4, model: 'guard', count: 2 }, x: 'Attack 4. You start with one.', f: 'They were told it would be a quiet night.', q: 0 },

  // ---- spells, up to 10 mana: they land when the enemy's next turn ends
  firebolt:  { n: 'Rude Fireball', t: 'spell', k: 'fire', c: 2, target: 'foe', spell: {}, x: 'Attack 2.', f: 'It yells the whole way there.', q: 3 },
  spores:    { n: 'Bad Mushrooms', t: 'spell', k: 'magic', c: 3, target: 'foe', spell: { burn: 1, turns: 3 }, x: 'Attack 3. If it gets through, the space is poisoned: 1 damage a turn for 3 turns.', f: 'One side makes you larger. All sides make you sorry.', q: 2 },
  ravens:    { n: 'Raven Storm', t: 'spell', k: 'sky', c: 4, target: 'foe', spell: { wide: 1 }, x: 'Attack 4, and attack 1 on every space around it.', f: 'They remember every face. Especially yours.', q: 2 },
  rust:      { n: 'Curse of Rust', t: 'spell', k: 'magic', c: 3, target: 'foe', spell: { rust: 1 }, x: 'Attack 3. If it gets through, the defences on the spaces around it break too.', f: 'Everything new is only waiting.', q: 2 },
  lightning: { n: 'Sky Tantrum', t: 'spell', k: 'magic', c: 5, target: 'foe', spell: { jump: 3 }, x: 'Attack 5. If it gets through, it jumps to their nearest other army for 3.', f: 'The clouds had a bad day.', q: 2 },
  siphon:    { n: 'Soul Sip', t: 'spell', k: 'ghost', c: 6, target: 'foe', spell: { drain: 4 }, x: 'Attack 6. If it gets through, your king heals 4.', f: 'Notes of cherry, smoke and regret.', q: 2 },
  skysword:  { n: 'Sword of the Sky', t: 'spell', k: 'sky', c: 7, target: 'foe', spell: {}, x: 'Attack 7.', f: 'Somebody up there dropped it. Somebody up there is sorry.', q: 2 },
  meteor:    { n: 'Furious Meteor', t: 'spell', k: 'fire', c: 9, target: 'foe', spell: { dead: 1 }, x: 'Attack 9. If it gets through, the space becomes dead land.', f: 'It has been angry since the dinosaurs.', q: 2 },
  planes:    { n: 'Paper Plane Raid', t: 'spell', k: 'sky', c: 3, target: 'foe', spell: { loot: 1 }, x: 'Attack 3. If it gets through, draw a card.', f: 'Every one of them is a very rude letter.', q: 2 },
  snowball:  { n: 'Cursed Snowball', t: 'spell', k: 'magic', c: 4, target: 'foe', spell: { chill: 1 }, x: 'Attack 4. Even if it is stopped, the army there is frozen for a turn.', f: 'It has been rolling since last winter.', q: 2 },
  balloon:   { n: 'Balloon Bombing', t: 'spell', k: 'sky', c: 6, target: 'foe', spell: { wide: 2 }, x: 'Attack 6, and attack 2 on every space around it.', f: 'Happy birthday. Run.', q: 2 },
  ghoststrike: { n: 'Ghost Strike', t: 'spell', k: 'ghost', c: 7, target: 'foe', spell: { raise: 3 }, x: 'Attack 7. If it gets through, a ghost army of 3 rises there and the space is yours.', f: 'Boo was only the warning.', q: 2 },
  piano:     { n: 'Falling Piano', t: 'spell', k: 'sky', c: 8, target: 'foe', spell: { cheer: 3 }, x: 'Attack 8. If it gets through, the crowd claps and you gain 3 fever.', f: 'It lands in C major. Then C everywhere.', q: 2 },
  train:     { n: 'The 3:15 Ghost Train', t: 'spell', k: 'ghost', c: 9, target: 'foe', spell: { jump: 4 }, x: 'Attack 9. If it gets through, it runs on into their nearest other army for 4.', f: 'It is never late. You are.', q: 2 },

  // ---- storms, 11 to 18 mana: the land itself attacks. wide = the attack on every space around the spot, whoever stands there
  longwinter:{ n: 'The Long Winter', t: 'storm', k: 'magic', c: 11, target: 'storm', storm: { wide: 3, chill: 1 }, x: 'Attack 11, and 3 around it. Every army left standing is frozen for a turn.', f: 'It was only meant to be a short one.', q: 2 },
  skycrack:  { n: 'The Sky Cracks', t: 'storm', k: 'magic', c: 12, target: 'storm', storm: { jump: 6 }, x: 'Attack 12. If it gets through, it jumps to their nearest other army for 6.', f: 'Something on the other side was knocking.', q: 2 },
  parade:    { n: 'The Midnight Parade', t: 'storm', k: 'ghost', c: 12, target: 'storm', storm: { wide: 2, raise: 4 }, x: 'Attack 12, and 2 around it. If it gets through, a ghost army of 4 takes the space.', f: 'Everyone you forgot, with drums.', q: 2 },
  wildfire:  { n: 'Walking Fire', t: 'storm', k: 'fire', c: 13, target: 'storm', storm: { wide: 3, burn: 2, turns: 2, dead: 1 }, x: 'Attack 13, and 3 around it. If it gets through, the spot burns on and becomes dead land.', f: 'It learned to walk. Nobody will say who taught it.', q: 2 },
  quake:     { n: 'The Ground Yawns', t: 'storm', k: 'ground', c: 14, target: 'storm', storm: { wide: 5, dead: 1 }, x: 'Attack 14, and 5 around it. If it gets through, the spot becomes dead land.', f: 'Even the ground is tired of this war.', q: 2 },
  starflood: { n: 'Star Flood', t: 'storm', k: 'magic', c: 15, target: 'storm', storm: { wide: 4, wash: 1 }, x: 'Attack 15, and 4 around it. Enemy land with nothing left on it is washed free.', f: 'Bring a boat. Bring a very quiet boat.', q: 2 },
  moonfall:  { n: 'Moonfall', t: 'storm', k: 'sky', c: 18, target: 'storm', storm: { wide: 6, dead: 1 }, x: 'The moon itself. Attack 18, and 6 around it. If it gets through, the spot becomes dead land.', f: 'She got tired of watching.', q: 1 },

  // ---- dreams, 0 to 4 mana: tricks that bend the rules
  tea:       { n: 'Moon Tea', t: 'dream', c: 0, target: 'none', dream: { reroll: 1 }, x: 'Roll your lower die again and keep the better one.', f: 'Steep for one century.', q: 2 },
  page:      { n: 'Forbidden Page', t: 'dream', c: 2, target: 'none', dream: { draw: 3 }, x: 'Draw 3 cards.', f: 'The book blinks first. Usually.', q: 2 },
  crow:      { n: 'Pickpocket Crow', t: 'dream', c: 2, target: 'player', dream: { steal: 1 }, x: 'Steal a random card from an enemy.', f: 'Shiny is a legal argument.', q: 2 },
  horn:      { n: 'Battle Horn', t: 'dream', c: 4, target: 'none', dream: { rally: 1 }, x: 'Every army you have gets +1.', f: 'It plays one note. The note is GO.', q: 2 },
  hiccup:    { n: 'Time Hiccup', t: 'dream', c: 3, target: 'player', dream: { delay: 1 }, x: 'One enemy cannot move their armies next turn.', f: 'Excuse me, said Tuesday.', q: 2 },
  banish:    { n: 'Back to Bed', t: 'dream', c: 4, target: 'army', dream: { banish: 1 }, x: 'Send one enemy army back to its own capital.', f: 'The door was never there. Now they are not either.', q: 2 },
};

export const TYPES = {
  defend: { name: 'Defend', icon: 'shield' }, army: { name: 'Attack', icon: 'sword' }, spell: { name: 'Spell', icon: 'bolt' }, storm: { name: 'Storm', icon: 'storm' }, dream: { name: 'Dream', icon: 'moon' },
};

export const HEROES = {
  knight:  { n: 'Sir Halden', cls: 'Moonlit Knight', realm: 'Moonveil Castle', col: '#4a9dff', keep: 'keep_moon', model: 'hero_knight',
    perk: 'Defend cards cost 1 less mana.', ult: 'Oath of the Dented Shield', ultx: 'Every space with your army on it, and your castle, gains a wall that blocks 5.', ultTarget: 'none',
    say: 'I lay down under a tree for one minute. One! Now the moon is looking at me.' },
  wizard:  { n: 'Mumblewick', cls: 'Hedge Wizard', realm: 'Hollowroot Tree', col: '#8be04e', keep: 'keep_root', model: 'hero_wizard',
    perk: 'Spells cost 1 less mana.', ult: 'Moonfall', ultx: 'Every army one enemy has in the open is hit for 4, right now.', ultTarget: 'player',
    say: 'I have been asleep for ninety years and I would like my hat back. Oh. It is on.' },
  scholar: { n: 'Wren Ashdown', cls: 'Night Scholar', realm: 'Ravenhall Academy', col: '#ff9a4d', keep: 'keep_raven', model: 'hero_scholar',
    perk: '1 extra card every round. Drawing extra cards costs 1 mana, not 2.', ult: 'The Unreadable Chapter', ultx: 'Draw 4 cards, then roll one more die to spend.', ultTarget: 'none',
    say: 'I fell asleep on page nine. I think page nine fell asleep on me.' },
  hollow:  { n: 'The Hollow King', cls: 'Choir Master', realm: 'Emberhollow Stones', col: '#b98bff', keep: 'keep_ember', model: 'hero_hollow',
    perk: 'Your attack cards get +1.', ult: 'Procession of the Hollow', ultx: 'Raise a ghost army of 5 on up to 3 of your empty spaces.', ultTarget: 'none',
    say: 'This is not my nightmare. I had the paperwork. Mine has better lighting.' },
};

export const QUESTS = {
  build:  { x: 'Place 3 defend cards', goal: 3 }, march: { x: 'Play 3 attack cards', goal: 3 }, cast: { x: 'Cast 3 spells or storms', goal: 3 },
  take:   { x: 'Take 3 enemy spaces', goal: 3 }, claim: { x: 'Claim 8 free spaces', goal: 8 }, hold: { x: 'Stop 2 attacks', goal: 2 },
  flurry: { x: 'Play 4 cards in one turn', goal: 4 }, dream: { x: 'Play 2 dream cards', goal: 2 },
};

export const EVENTS = {
  bloodmoon: { n: 'Blood Moon', x: 'Attacking armies get +1 this round.', sky: 'red' },
  tide:      { n: 'Mana Tide', x: 'Everyone rolls one more die and keeps the best two.', sky: 'cyan' },
  harvest:   { n: 'Feeding Moon', x: 'Every army grows by 1.', sky: 'gold' },
  fog:       { n: 'Sleepy Fog', x: 'Spells and storms get -1 this round.', sky: 'grey' },
  starfall:  { n: 'Starfall', x: 'A star hits everyone\'s strongest army for 2.', sky: 'blue' },
  laugh:     { n: 'The Laughing Wind', x: 'Everyone draws a card.', sky: 'pink' },
  calm:      { n: 'A Quiet Minute', x: 'Nothing happens. That is worse, somehow.', sky: 'violet' },
};

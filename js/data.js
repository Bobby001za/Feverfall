// Every card, hero, quest and fever event in the game. Change numbers here and the whole game follows.
export const RULES = { keep: 30, land: 12, pillow: 2, hand: 6, handMax: 9, draw: 2, mercy: 8, redream: 2, feverMax: 12, collapse: 10, turnSeconds: 90 };

export const LANDS = {
  farm: { name: 'Farm', perk: 'Draw 1 extra card each turn', short: '+1 card' },
  well: { name: 'Moonwell', perk: '+3 mana on every roll', short: '+3 mana' },
  camp: { name: 'War Camp', perk: 'Your armies get +1 strength', short: '+1 army' },
};
export const PLACES = ['farm', 'camp', 'well', 'keep'];

// target: own = one of your places, foe = an enemy place, player = a whole enemy, march = an army coming at you, none
// def:  wall = soaks up damage, tower = hits every army that arrives, uses = how many armies it can hit
// army: str = strength. fly ignores walls. ghost ignores towers. tough halves towers. siege doubles against walls and may hit a Keep any time.
export const CARDS = {
  // ---- defend, 1 to 5 mana
  inferno:   { n: 'Inferno Tower', t: 'defend', c: 5, target: 'own', def: { tower: 5, uses: 3 }, x: 'Burns every army that comes here for 5. Lasts 3 armies.', f: 'It has a mouth. Do not ask what it eats.', q: 3 },
  frostbell: { n: 'Frostbell Tower', t: 'defend', c: 4, target: 'own', def: { tower: 3, uses: 2, chill: 1 }, x: 'Hits armies for 3, and survivors freeze for a turn. Lasts 2 armies.', f: 'Ding. You are a snowman now.', q: 3 },
  wall:      { n: 'Grumpy Wall', t: 'defend', c: 2, target: 'own', def: { wall: 6 }, x: 'Soaks up 6 damage.', f: 'Wall does not like you either.', q: 4 },
  bramble:   { n: 'Bramble Hedge', t: 'defend', c: 1, target: 'own', def: { wall: 2, tower: 1, uses: 9 }, x: 'Soaks up 2 damage and pricks each army for 1.', f: 'Hugs are available. Regret is included.', q: 3 },
  guard:     { n: 'Sir Dents-a-Lot', t: 'defend', c: 3, target: 'own', def: { wall: 3, tower: 3, uses: 2 }, x: 'Hits 2 armies for 3 and soaks up 3 damage.', f: 'Nine hundred battles. Zero wins. Still here.', q: 3 },
  gargoyle:  { n: 'Gargoyle Watch', t: 'defend', c: 3, target: 'own', def: { spellproof: 1, tower: 2, uses: 2 }, x: 'Eats the next spell cast here. Hits 2 armies for 2.', f: 'He naps with one eye open. Both are rocks.', q: 2 },
  ward:      { n: 'Moon Ward', t: 'defend', c: 5, target: 'own', def: { ward: 1 }, x: 'The next attack here, of any size, does nothing.', f: 'A small piece of moon that owes you a favour.', q: 2 },
  golem:     { n: 'Old Mossy', t: 'defend', c: 5, target: 'own', def: { wall: 8, tower: 2, uses: 2 }, x: 'Soaks up 8 damage and hits 2 armies for 2.', f: 'He was a hill until someone said please.', q: 2 },
  mirror:    { n: 'Mirror of Nope', t: 'defend', c: 5, target: 'own', def: { mirror: 1 }, x: 'The next attack here turns round and hits its sender.', f: 'Nope, says the mirror. You.', q: 2 },
  scarecrow: { n: 'Pumpkin Pete', t: 'defend', c: 1, target: 'own', def: { tower: 4, uses: 1 }, x: 'Scares 4 strength out of the next army.', f: 'His smile was carved by someone in a hurry.', q: 3 },
  sprites:   { n: 'Mending Sprites', t: 'defend', c: 2, target: 'own', heal: 5, x: 'Heal one of your places by 5.', f: 'They fix things by humming at them.', q: 3 },
  rebuild:   { n: 'Raise the Barn', t: 'defend', c: 4, target: 'own', heal: 6, rebuild: 1, x: 'Bring a fallen land back with 6 health, or heal a place by 6.', f: 'Many hands, one hammer, no plan.', q: 3 },

  // ---- armies, up to 10 mana: they march now and strike at the start of your next turn
  bats:      { n: 'Bat Swarm', t: 'army', c: 2, target: 'foe', army: { str: 3, fly: 1, model: 'bat', count: 4 }, x: 'Army of 3. Flies over walls.', f: 'They only want to be included.', q: 3 },
  goblins:   { n: 'Goblin Pickpockets', t: 'army', c: 3, target: 'foe', army: { str: 4, steal: 1, model: 'goblin', count: 3 }, x: 'Army of 4. If they get through, they steal a card.', f: 'Finders keepers. Keepers runners.', q: 3 },
  gloop:     { n: 'Gloop Troop', t: 'army', c: 3, target: 'foe', army: { str: 4, split: 1, model: 'gloop', count: 3 }, x: 'Army of 4. If a tower stops it, 2 strength crawls back next turn.', f: 'You cannot defeat a feeling.', q: 3 },
  skeletons: { n: 'Skeleton Army', t: 'army', c: 4, target: 'foe', army: { str: 7, model: 'skeleton', count: 5 }, x: 'Army of 7.', f: 'Dead tired. Still on time.', q: 4 },
  choir:     { n: 'The Hollow Choir', t: 'army', c: 5, target: 'foe', army: { str: 6, ghost: 1, model: 'choir', count: 4 }, x: 'Army of 6. Towers cannot touch them.', f: 'They hum the song you forgot on waking.', q: 3 },
  rider:     { n: 'The Black Rider', t: 'army', c: 6, target: 'foe', army: { str: 7, rush: 1, model: 'rider', count: 1 }, x: 'Army of 7. Strikes right now.', f: 'He was already behind you.', q: 3 },
  catapult:  { n: 'Old Bessie', t: 'army', c: 6, target: 'foe', army: { str: 7, siege: 1, model: 'catapult', count: 1 }, x: 'Army of 7. Double damage to walls. Can hit a Keep any time.', f: 'She only knows one trick. It is a rock.', q: 3 },
  dread:     { n: 'Dread Knights', t: 'army', c: 7, target: 'foe', army: { str: 11, model: 'dread', count: 2 }, x: 'Army of 11.', f: 'Their armour is empty. So is their calendar.', q: 3 },
  treant:    { n: 'Grumbleroot', t: 'army', c: 8, target: 'foe', army: { str: 12, tough: 1, model: 'treant', count: 1 }, x: 'Army of 12. Towers do half damage to it.', f: 'Someone carved a heart in him. He wants a word.', q: 2 },
  dragon:    { n: 'Gorgomunda', t: 'army', c: 10, target: 'foe', army: { str: 14, fly: 1, burn: 2, model: 'dragon', count: 1 }, x: 'Army of 14. Flies over walls and leaves a fire: 2 a turn, 2 turns.', f: 'The biggest thing in the dream, and she is ticklish.', q: 2 },

  // ---- spells, up to 10 mana: they strike at once
  firebolt:  { n: 'Rude Fireball', t: 'spell', c: 2, target: 'foe', spell: { dmg: 3 }, x: 'Deal 3 damage at once.', f: 'It yells the whole way there.', q: 4 },
  spores:    { n: 'Bad Mushrooms', t: 'spell', c: 3, target: 'foe', spell: { burn: 2, turns: 3 }, x: 'Poison a place: 2 damage a turn for 3 turns.', f: 'One side makes you larger. All sides make you sorry.', q: 3 },
  ravens:    { n: 'Raven Storm', t: 'spell', c: 4, target: 'player', spell: { all: 2 }, x: 'Deal 2 damage to every place one enemy owns.', f: 'They remember every face. Especially yours.', q: 3 },
  rust:      { n: 'Curse of Rust', t: 'spell', c: 3, target: 'foe', spell: { rust: 1, dmg: 1 }, x: 'Break the strongest defence at a place, then deal 1.', f: 'Everything new is only waiting.', q: 3 },
  lightning: { n: 'Sky Tantrum', t: 'spell', c: 5, target: 'foe', spell: { dmg: 5, pierce: 1 }, x: 'Deal 5 damage at once. Ignores walls.', f: 'The clouds had a bad day.', q: 3 },
  siphon:    { n: 'Soul Sip', t: 'spell', c: 6, target: 'foe', spell: { dmg: 5, drain: 4 }, x: 'Deal 5 damage and heal your Keep by 4.', f: 'Notes of cherry, smoke and regret.', q: 2 },
  skysword:  { n: 'Sword of the Sky', t: 'spell', c: 7, target: 'foe', spell: { dmg: 9 }, x: 'Deal 9 damage at once.', f: 'Somebody up there dropped it. Somebody up there is sorry.', q: 3 },
  meteor:    { n: 'Furious Meteor', t: 'spell', c: 9, target: 'foe', spell: { dmg: 10, burn: 2, turns: 2 }, x: 'Deal 10 damage, then 2 a turn for 2 turns.', f: 'It has been angry since the dinosaurs.', q: 2 },

  // ---- dreams, 0 to 4 mana: tricks that bend the rules
  tea:       { n: 'Moon Tea', t: 'dream', c: 0, target: 'none', dream: { mana: 4 }, x: 'Gain 4 mana this turn.', f: 'Steep for one century.', q: 3 },
  page:      { n: 'Forbidden Page', t: 'dream', c: 2, target: 'none', dream: { draw: 3 }, x: 'Draw 3 cards.', f: 'The book blinks first. Usually.', q: 3 },
  crow:      { n: 'Pickpocket Crow', t: 'dream', c: 2, target: 'player', dream: { steal: 1 }, x: 'Steal a random card from an enemy.', f: 'Shiny is a legal argument.', q: 2 },
  horn:      { n: 'Battle Horn', t: 'dream', c: 3, target: 'none', dream: { rally: 3 }, x: 'Every army you have marching gets +3 strength.', f: 'It plays one note. The note is GO.', q: 2 },
  hiccup:    { n: 'Time Hiccup', t: 'dream', c: 3, target: 'none', dream: { delay: 1 }, x: 'Every army marching at you loses a turn.', f: 'Excuse me, said Tuesday.', q: 2 },
  banish:    { n: 'Back to Bed', t: 'dream', c: 4, target: 'march', dream: { banish: 1 }, x: 'Remove one army marching at you.', f: 'The door was never there. Now they are not either.', q: 2 },
};

export const TYPES = {
  defend: { name: 'Defend', icon: 'shield' }, army: { name: 'Army', icon: 'sword' }, spell: { name: 'Spell', icon: 'bolt' }, dream: { name: 'Dream', icon: 'moon' },
};

export const HEROES = {
  knight:  { n: 'Sir Halden', cls: 'Moonlit Knight', realm: 'Moonveil Castle', col: '#3fd0b0', keep: 'keep_moon', model: 'hero_knight',
    perk: 'Defend cards cost 1 less mana.', ult: 'Oath of the Dented Shield', ultx: 'Every place you own gains a wall of 4.', ultTarget: 'none',
    say: 'I lay down under a tree for one minute. One! Now the moon is looking at me.' },
  wizard:  { n: 'Mumblewick', cls: 'Hedge Wizard', realm: 'Hollowroot Tree', col: '#8be04e', keep: 'keep_root', model: 'hero_wizard',
    perk: 'Spells cost 1 less mana.', ult: 'Moonfall', ultx: 'Deal 4 damage to every place one enemy owns.', ultTarget: 'player',
    say: 'I have been asleep for ninety years and I would like my hat back. Oh. It is on.' },
  scholar: { n: 'Wren Ashdown', cls: 'Night Scholar', realm: 'Ravenhall Academy', col: '#ff9a4d', keep: 'keep_raven', model: 'hero_scholar',
    perk: 'Re-dreaming costs you 1 mana, not 2.', ult: 'The Unreadable Chapter', ultx: 'Draw 3 cards and gain 5 mana.', ultTarget: 'none',
    say: 'I fell asleep on page nine. I think page nine fell asleep on me.' },
  hollow:  { n: 'The Hollow King', cls: 'Choir Master', realm: 'Emberhollow Stones', col: '#b98bff', keep: 'keep_ember', model: 'hero_hollow',
    perk: 'Your armies march with +2 strength.', ult: 'Procession of the Hollow', ultx: 'Send a ghost army of 8 at every enemy.', ultTarget: 'none',
    say: 'This is not my nightmare. I had the paperwork. Mine has better lighting.' },
};

export const QUESTS = {
  build:  { x: 'Place 3 defend cards', goal: 3 }, march: { x: 'Send 3 armies', goal: 3 }, cast: { x: 'Cast 3 spells', goal: 3 },
  hurt:   { x: 'Deal 15 damage', goal: 15 }, raze: { x: 'Topple an enemy land', goal: 1 }, hold: { x: 'Stop 2 armies at your walls', goal: 2 },
  flurry: { x: 'Play 4 cards in one turn', goal: 4 }, dream: { x: 'Play 2 dream cards', goal: 2 },
};

export const EVENTS = {
  bloodmoon: { n: 'Blood Moon', x: 'All attacks deal +2 damage this round.', sky: 'red' },
  tide:      { n: 'Mana Tide', x: 'Everyone gets +5 mana this round.', sky: 'cyan' },
  harvest:   { n: 'Harvest Moon', x: 'Every standing land heals 3.', sky: 'gold' },
  fog:       { n: 'Sleepy Fog', x: 'Towers do half damage this round.', sky: 'grey' },
  starfall:  { n: 'Starfall', x: 'A star hits everyone\'s healthiest land for 2.', sky: 'blue' },
  laugh:     { n: 'The Laughing Wind', x: 'Everyone draws a card.', sky: 'pink' },
  calm:      { n: 'A Quiet Minute', x: 'Nothing happens. That is worse, somehow.', sky: 'violet' },
};

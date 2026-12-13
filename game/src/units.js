// Unit definitions: four lighthouse wardens vs four kinds of tide-ghost.
// Each hero has a basic attack plus two skills; combos are the point:
// mark + focus fire, drag into shallows, ignite oil, shield + taunt.

export const HERO_KINDS = {
  keeper: {
    kind: 'keeper', name: 'Maren', title: 'Keeper', side: 'hero',
    hp: 26, move: 4, speed: 6, color: '#ffb84d', dark: '#8a5a1d',
    weapon: { name: 'Lantern maul', minRange: 1, maxRange: 1, damage: [6, 9], hit: 85 },
    blurb: 'Lantern aura: adjacent allies +10% accuracy.',
    skills: [
      { id: 'ignite', name: 'Ignite Oil', key: '2', cooldown: 2, range: 3, target: 'oil',
        blurb: 'Set a lamp-oil tile ablaze (3 dmg/turn to whoever stands in it).' },
      { id: 'banish', name: 'Banishing Flare', key: '3', cooldown: 3, range: 2, target: 'foe',
        blurb: 'Blinding flare: 4 dmg and stuns a ghost for one activation.' },
    ],
  },
  harpooner: {
    kind: 'harpooner', name: 'Ivo', title: 'Harpooner', side: 'hero',
    hp: 20, move: 4, speed: 7, color: '#57d7c4', dark: '#1d7a6e',
    weapon: { name: 'Harpoon', minRange: 2, maxRange: 4, damage: [5, 8], hit: 75 },
    blurb: 'Long reach, dead zone up close. Soaked targets take +2.',
    skills: [
      { id: 'drag', name: 'Drag Hook', key: '2', cooldown: 2, range: 4, target: 'foe',
        blurb: 'Hook a ghost and drag it 1 tile toward Ivo (into water? into fire?).' },
      { id: 'pin', name: 'Pinning Shot', key: '3', cooldown: 3, range: 4, target: 'foe',
        blurb: '5 dmg and roots the target: no movement next activation.' },
    ],
  },
  tidecaller: {
    kind: 'tidecaller', name: 'Sella', title: 'Tidecaller', side: 'hero',
    hp: 18, move: 4, speed: 5, color: '#6fc3ff', dark: '#2b6ea8',
    weapon: { name: 'Tide bolt', minRange: 1, maxRange: 3, damage: [4, 7], hit: 80 },
    blurb: 'Healer and shover. Soaked targets take +2 from her bolt.',
    skills: [
      { id: 'wave', name: 'Shoving Wave', key: '2', cooldown: 2, range: 3, target: 'foe',
        blurb: 'Push a ghost 2 tiles away and soak it. Walls and deep water hurt.' },
      { id: 'mend', name: 'Mend & Shield', key: '3', cooldown: 3, range: 3, target: 'ally',
        blurb: 'Heal an ally 8 and shield them (next hit halved).' },
    ],
  },
  scout: {
    kind: 'scout', name: 'Pip', title: 'Scout', side: 'hero',
    hp: 17, move: 6, speed: 9, color: '#b8ff9e', dark: '#4d8a35',
    weapon: { name: 'Twin knives', minRange: 1, maxRange: 1, damage: [4, 6], hit: 90, double: true },
    blurb: 'Fastest feet on the causeway. Knives strike twice.',
    skills: [
      { id: 'mark', name: 'Mark Prey', key: '2', cooldown: 1, range: 5, target: 'foe',
        blurb: 'Mark a ghost: whole squad +15% accuracy against it for 2 rounds.' },
      { id: 'smoke', name: 'Smoke Veil', key: '3', cooldown: 3, range: 0, target: 'self',
        blurb: 'Vanish in lamp-smoke: +35% evasion until Pip\'s next turn.' },
    ],
  },
};

export const FOE_KINDS = {
  drifter: {
    kind: 'drifter', name: 'Drifter', title: 'Drift Ghost', side: 'foe',
    hp: 14, move: 4, speed: 6, color: '#c9b8ff', dark: '#6a3fa0',
    weapon: { name: 'Cold grasp', minRange: 1, maxRange: 1, damage: [4, 7], hit: 75 },
    blurb: 'A drowned sailor still looking for the shore.',
  },
  spitter: {
    kind: 'spitter', name: 'Spitter', title: 'Brine Spitter', side: 'foe',
    hp: 12, move: 3, speed: 5, color: '#9fe870', dark: '#4a7a2e',
    weapon: { name: 'Brine spit', minRange: 2, maxRange: 4, damage: [4, 6], hit: 70 },
    blurb: 'Lobs corrosive brine from behind the reef rocks.',
  },
  brute: {
    kind: 'brute', name: 'Brute', title: 'Tide Brute', side: 'foe',
    hp: 34, move: 3, speed: 3, color: '#ff9a8a', dark: '#94402e',
    weapon: { name: 'Hull-crush', minRange: 1, maxRange: 1, damage: [7, 11], hit: 70 },
    blurb: 'Slow, vast, and very hard to argue with.',
  },
  caller: {
    kind: 'caller', name: 'Caller', title: 'The Tide Caller', side: 'foe',
    hp: 24, move: 3, speed: 8, color: '#7ef0ff', dark: '#2e7a94',
    weapon: { name: 'Drowning hymn', minRange: 1, maxRange: 3, damage: [4, 6], hit: 75 },
    blurb: 'Sings more ghosts out of the water and hastens the rest.',
  },
};

let nextUnitId = 1;

export function spawnUnit(def, col, row, hpOverride) {
  return {
    id: nextUnitId++,
    kind: def.kind, name: def.name, title: def.title, side: def.side,
    col, row, px: col, py: row, // px/py are animated render positions (tile units)
    maxHp: def.hp, hp: hpOverride ?? def.hp,
    move: def.move, speed: def.speed,
    weapon: def.weapon, skills: def.skills || [], blurb: def.blurb,
    color: def.color, dark: def.dark,
    status: {},            // statusId -> rounds remaining
    cooldowns: {},         // skillId -> rounds remaining
    rooted: 0, evading: 0,
    moveLeft: 0, actionLeft: 0,
    intent: null,          // enemy plan shown to the player
    flash: 0, lunge: 0, lungeDir: [0, 0], dead: false, deathT: 0,
  };
}

export function resetUnitIds() {
  nextUnitId = 1;
}

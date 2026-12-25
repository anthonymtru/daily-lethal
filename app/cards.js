// Card data. Names, costs and Might follow the printed cards; effect text is a short paraphrase.
// t: 'u' unit | 's' spell.  d: domain letter(s).  e: Energy.  p: Power.  m: Might.
// hide: has Hidden.  k: keywords.  sp: spell speed ('A' Action, 'R' Reaction, none = main phase only).  s: set, when it isn't Origins.
const DOMAINS = {
  f: { n: 'Fury', c: '#d8432f' }, c: { n: 'Calm', c: '#3f9a5b' }, m: { n: 'Mind', c: '#2f7fc4' },
  b: { n: 'Body', c: '#d9772a' }, h: { n: 'Chaos', c: '#8a55b8' }, o: { n: 'Order', c: '#c79a1f' }
};
const CARDS = {
  // Fury
  scorcher: { n: 'Blazing Scorcher', t: 'u', d: 'f', e: 5, m: 5, k: { accel: 1 }, x: '' },
  rearguard: { n: 'Legion Rearguard', t: 'u', d: 'f', e: 2, m: 2, k: { accel: 1 }, x: '' },
  enforcer: { n: 'Chemtech Enforcer', t: 'u', d: 'f', e: 2, m: 2, k: { assault: 2 }, x: 'When played, discard 1.' },
  hopeful: { n: 'Noxus Hopeful', t: 'u', d: 'f', e: 4, m: 4, x: 'Legion: costs 2 less if you have played another card this turn.' },
  duo: { n: 'Dangerous Duo', t: 'u', d: 'f', e: 3, m: 3, x: 'Legion: when played, if you have played another card this turn, give a unit +2 Might this turn.' },
  vayne: { n: 'Vayne, Hunter', t: 'u', d: 'f', e: 4, p: 1, m: 2, k: { assault: 3 }, x: 'Enters ready if an opponent controls a battlefield.' },
  farron: { n: 'Captain Farron', t: 'u', d: 'f', e: 4, p: 1, m: 5, x: 'Other friendly units here have Assault 1.' },
  vi: { n: 'Vi, Destructive', t: 'u', d: 'f', e: 2, p: 1, m: 3, k: { gank: 1 }, x: 'Recycle 1 card from your trash: +1 Might this turn (main phase only).' },
  wurm: { n: 'Magma Wurm', t: 'u', d: 'f', e: 8, p: 1, m: 8, x: 'Your other units enter ready.' },
  trynd: { n: 'Tryndamere, Barbarian', t: 'u', d: 'f', e: 7, p: 2, m: 8, x: 'When he conquers after an attack, score 1 point if you assigned 5 or more excess damage.' },
  cleave: { n: 'Cleave', t: 's', d: 'f', e: 1, sp: 'A', x: 'Give a unit Assault 3 this turn.' },
  ray: { n: 'Hextech Ray', t: 's', d: 'f', e: 1, p: 1, sp: 'A', x: 'Deal 3 to a unit at a battlefield.' },
  seeker: { n: 'Void Seeker', t: 's', d: 'f', e: 3, p: 1, sp: 'A', x: 'Deal 4 to a unit at a battlefield. Draw 1.' },
  disint: { n: 'Disintegrate', t: 's', d: 'f', e: 4, sp: 'A', x: 'Deal 3 to a unit at a battlefield. If that kills it, draw 1.' },
  fstar: { n: 'Falling Star', t: 's', d: 'f', e: 2, p: 2, x: 'Deal 3 to a unit, twice. You may pick different units.' },
  excited: { n: 'Get Excited!', t: 's', d: 'f', e: 2, p: 1, sp: 'A', x: 'Discard 1. Deal damage equal to its Energy cost to a unit at a battlefield.' },
  // Body
  mate: { n: 'First Mate', t: 'u', d: 'b', e: 3, m: 3, x: 'When played, ready another unit.' },
  rookie: { n: 'Pit Rookie', t: 'u', d: 'b', e: 2, m: 2, x: 'When played, buff another friendly unit.' },
  corsair: { n: 'Crackshot Corsair', t: 'u', d: 'b', e: 3, m: 3, x: 'When attacking, deal 1 to an enemy unit here.' },
  dune: { n: 'Dune Drake', t: 'u', d: 'b', e: 5, m: 5, x: 'When attacking, +2 Might this turn if a ready enemy unit is here.' },
  warwick: { n: 'Warwick, Hunter', t: 'u', d: 'b', e: 6, p: 1, m: 5, x: 'Enters ready. When attacking, kill every damaged enemy unit here.' },
  anivia: { n: 'Anivia, Primal', t: 'u', d: 'b', e: 7, p: 2, m: 8, x: 'When attacking, deal 3 to all enemy units here.' },
  bully: { n: 'Bilgewater Bully', t: 'u', d: 'b', e: 6, m: 6, x: 'Has Ganking while buffed.' },
  kinkou: { n: 'Kinkou Monk', t: 'u', d: 'b', e: 4, p: 1, m: 4, x: 'When played, buff up to two other friendly units.' },
  challenge: { n: 'Challenge', t: 's', d: 'b', e: 2, p: 1, sp: 'A', x: 'A friendly unit and an enemy unit deal damage equal to their Might to each other.' },
  primal: { n: 'Primal Strength', t: 's', d: 'b', e: 4, p: 1, sp: 'A', x: 'Give a unit +7 Might this turn.' },
  flurry: { n: 'Flurry of Blades', t: 's', d: 'b', e: 1, sp: 'R', x: 'Deal 1 to every unit at battlefields, yours included.' },
  wallop: { n: 'Wallop', t: 's', d: 'b', e: 2, sp: 'A', x: 'Ready a unit. You may spend a buff to play this for free.' },
  confront: { n: 'Confront', t: 's', d: 'b', e: 2, sp: 'A', x: 'Units you play this turn enter ready. Draw 1.' },
  barrage: { n: 'Cannon Barrage', t: 's', d: 'b', e: 2, p: 1, sp: 'R', x: 'Deal 2 to all enemy units in combat.' },
  // Chaos
  kayn: { n: 'Kayn, Unleashed', t: 'u', d: 'h', e: 6, p: 1, m: 6, k: { gank: 1 }, x: 'Takes no damage if he has moved twice this turn.' },
  yasuo: { n: 'Yasuo, Windrider', t: 'u', d: 'h', e: 5, p: 1, m: 4, k: { gank: 1 }, x: 'The third time he moves in a turn, score 1 point.' },
  deckhand: { n: 'Sneaky Deckhand', t: 'u', d: 'h', e: 3, m: 2, x: 'May be played to an open battlefield.' },
  scout: { n: 'Sai Scout', t: 'u', d: 'h', e: 6, m: 5, x: 'May be played to an open battlefield.' },
  mf: { n: 'Miss Fortune, Buccaneer', t: 'u', d: 'h', e: 4, p: 1, m: 4, x: 'She and your other units may be played to open battlefields.' },
  skulker: { n: 'Shipyard Skulker', t: 'u', d: 'h', e: 3, m: 3, x: '' },
  dancer: { n: 'Ribbon Dancer', s: 'sfd', t: 'u', d: 'c', e: 3, m: 3, x: 'When it moves to a battlefield, give another friendly unit +1 Might this turn.' },
  marauder: { n: 'Maddened Marauder', t: 'u', d: 'h', e: 5, m: 4, k: { tank: 1 }, x: 'When played, move a unit from a battlefield to its base.' },
  jinx: { n: 'Jinx, Rebel', t: 'u', d: 'h', e: 5, p: 1, m: 5, x: 'When you discard, ready her and give her +1 Might this turn.' },
  ride: { n: 'Ride the Wind', t: 's', d: 'h', e: 2, p: 1, sp: 'A', x: 'Move a friendly unit and ready it.' },
  gust: { n: 'Gust', t: 's', d: 'h', e: 1, sp: 'R', x: 'Return a unit with 3 Might or less at a battlefield to its owner’s hand.' },
  rebuke: { n: 'Rebuke', t: 's', d: 'h', e: 2, p: 2, sp: 'A', x: 'Return a unit at a battlefield to its owner’s hand.' },
  // Calm
  stalwart: { n: 'Stalwart Poro', t: 'u', d: 'c', e: 2, m: 2, k: { shield: 1 }, x: '' },
  sunlit: { n: 'Sunlit Guardian', t: 'u', d: 'c', e: 3, m: 3, k: { shield: 1, tank: 1 }, x: '' },
  bearer: { n: 'Solari Shieldbearer', t: 'u', d: 'c', e: 3, m: 2, x: 'When played, stun a unit.' },
  wielder: { n: 'Wielder of Water', t: 'u', d: 'c', e: 3, m: 2, x: '+2 Might while attacking or defending alone.' },
  phantom: { n: 'Playful Phantom', t: 'u', d: 'c', e: 5, m: 5, x: '' },
  elder: { n: 'Wizened Elder', t: 'u', d: 'c', e: 4, m: 4, x: 'Gets an additional +1 Might while buffed.' },
  taric: { n: 'Taric, Protector', t: 'u', d: 'c', e: 4, p: 1, m: 4, k: { shield: 1, tank: 1 }, x: 'Other friendly units here have Shield 1.' },
  charm: { n: 'Charm', t: 's', d: 'c', e: 1, p: 1, x: 'Move an enemy unit. Main phase only.' },
  engarde: { n: 'En Garde', t: 's', d: 'c', e: 1, sp: 'R', x: 'Give a friendly unit +1 Might this turn, +2 instead if it is your only unit there.' },
  discipline: { n: 'Discipline', t: 's', d: 'c', e: 2, sp: 'R', x: 'Give a unit +2 Might this turn. Draw 1.' },
  prison: { n: 'Rune Prison', t: 's', d: 'c', e: 2, p: 1, sp: 'A', x: 'Stun a unit.' },
  lbreath: { n: 'Last Breath', t: 's', d: 'ch', e: 3, p: 2, sp: 'A', x: 'Ready a friendly unit. It deals damage equal to its Might to an enemy unit at a battlefield.' },
  // Mind
  apprentice: { n: 'Eager Apprentice', t: 'u', d: 'm', e: 3, m: 3, x: 'While at a battlefield, your spells cost 1 less Energy (minimum 1).' },
  fae: { n: 'Blastcone Fae', t: 'u', d: 'm', e: 2, p: 1, m: 2, x: 'When played, give a unit -2 Might this turn (minimum 1).' },
  yordle: { n: 'Lecturing Yordle', t: 'u', d: 'm', e: 3, m: 2, k: { tank: 1 }, x: 'When played, draw 1.' },
  student: { n: 'Ravenbloom Student', t: 'u', d: 'm', e: 2, m: 2, x: 'When you play a spell, +1 Might this turn.' },
  colossus: { n: 'Jeweled Colossus', t: 'u', d: 'm', e: 5, m: 5, k: { shield: 1 }, x: '' },
  mech: { n: 'Mega-Mech', t: 'u', d: 'm', e: 7, m: 8, x: '' },
  rex: { n: 'Riptide Rex', t: 'u', d: 'm', e: 6, p: 2, m: 6, x: 'When played, deal 6 to an enemy unit at a battlefield.' },
  watcher: { n: 'Thousand-Tailed Watcher', t: 'u', d: 'm', e: 7, p: 1, m: 7, k: { accel: 1 }, x: 'When played, give enemy units -3 Might this turn (minimum 1).' },
  smother: { n: 'Sprite Mother', t: 'u', d: 'm', e: 4, p: 1, m: 3, x: 'When played, play a ready 3 Might Sprite token here.' },
  smoke: { n: 'Smoke Screen', t: 's', d: 'm', e: 2, p: 1, sp: 'R', x: 'Give a unit -4 Might this turn (minimum 1).' },
  stupefy: { n: 'Stupefy', t: 's', d: 'm', e: 1, sp: 'R', x: 'Give a unit -1 Might this turn (minimum 1). Draw 1.' },
  comet: { n: 'Falling Comet', t: 's', d: 'm', e: 5, sp: 'A', x: 'Deal 6 to a unit at a battlefield.' },
  mutation: { n: 'Convergent Mutation', t: 's', d: 'm', e: 2, p: 1, sp: 'R', x: 'Raise a friendly unit’s Might to match another friendly unit this turn.' },
  // Order
  daring: { n: 'Daring Poro', t: 'u', d: 'o', e: 2, m: 2, k: { assault: 1 }, x: '' },
  petty: { n: 'Petty Officer', t: 'u', d: 'o', e: 5, m: 5, k: { assault: 1 }, x: '' },
  sergeant: { n: 'Vanguard Sergeant', t: 'u', d: 'o', e: 4, m: 4, x: '' },
  captain: { n: 'Vanguard Captain', t: 'u', d: 'o', e: 3, p: 1, m: 3, x: 'Legion: when played, if you have played another card this turn, play two 1 Might Recruits here.' },
  drummer: { n: 'Noxian Drummer', t: 'u', d: 'o', e: 3, m: 3, x: 'When it moves to a battlefield, play a 1 Might Recruit here.' },
  leona: { n: 'Leona, Determined', t: 'u', d: 'o', e: 4, p: 1, m: 4, k: { shield: 1 }, x: 'When attacking, stun an enemy unit here.' },
  chief: { n: 'Solari Chief', t: 'u', d: 'o', e: 5, p: 1, m: 4, x: 'When played, choose an enemy unit. If it is stunned, kill it. Otherwise, stun it.' },
  darius: { n: 'Darius, Executioner', t: 'u', d: 'o', e: 6, p: 1, m: 6, x: 'Other friendly units here have +1 Might. Legion: when played, ready him if you have played another card this turn.' },
  seekerg: { n: 'Trifarian Gloryseeker', t: 'u', d: 'o', e: 2, m: 2, x: 'Legion: when played, buff itself if you have played another card this turn.' },
  b2b: { n: 'Back to Back', t: 's', d: 'o', e: 3, sp: 'R', x: 'Give two friendly units +2 Might each this turn.' },
  blade: { n: 'Hidden Blade', t: 's', d: 'o', e: 2, p: 1, sp: 'A', x: 'Kill a unit at a battlefield. Its controller draws 2.' },
  vengeance: { n: 'Vengeance', t: 's', d: 'o', e: 4, p: 2, x: 'Kill a unit. Main phase only.' },
  // Tokens
  recruit: { n: 'Recruit', t: 'u', d: 'o', e: 0, m: 1, tok: 1, x: 'Token.' },
  sprite: { n: 'Sprite', t: 'u', d: 'm', e: 0, m: 3, tok: 1, x: 'Token. Temporary: dies at the start of your next turn.' }
};
const LEGENDS = {
  unforgiven: { n: 'Unforgiven', w: 'Yasuo', d: 'ch', x: '2 Energy, exhaust: move a friendly unit to or from its base.' },
  monk: { n: 'Blind Monk', w: 'Lee Sin', d: 'cb', x: '1 Energy, exhaust: buff a friendly unit.' },
  bounty: { n: 'Bounty Hunter', w: 'Miss Fortune', d: 'bh', x: 'Exhaust: give a unit Ganking this turn.' },
  noxus: { n: 'Hand of Noxus', w: 'Darius', d: 'fo', x: 'Exhaust: gain 1 Energy. Needs a card played this turn (Legion).' },
  voidd: { n: 'Daughter of the Void', w: 'Kai’Sa', d: 'fm', x: 'Exhaust: pay 1 Power of a spell’s cost.' },
  cannon: { n: 'Loose Cannon', w: 'Jinx', d: 'fh', x: 'Draws a card at the start of your turn if your hand is nearly empty. No effect this turn.' },
  dawn: { n: 'Radiant Dawn', w: 'Leona', d: 'co', x: 'When you stun an enemy unit, buff a friendly unit.' },
  arcane: { n: 'Herald of the Arcane', w: 'Viktor', d: 'mo', x: '1 Energy, exhaust: play a 1 Might Recruit.' },
  // Used for opponents
  fox: { n: 'Nine-Tailed Fox', w: 'Ahri', d: 'cm', x: 'When an enemy unit attacks a battlefield they control, it gets -1 Might this turn (minimum 1).' },
  lady: { n: 'Lady of Luminosity', w: 'Lux', d: 'mo', x: 'Draws when they play an expensive spell. No effect this turn.' },
  demacia: { n: 'Might of Demacia', w: 'Garen', d: 'bo', x: 'Draws when they conquer with four or more units. No effect this turn.' }
};
const FIELDS = {
  warcamp: { n: 'Trifarian War Camp', x: 'Units here have +1 Might.' },
  hillock: { n: 'Windswept Hillock', x: 'Units here have Ganking.' },
  lair: { n: 'Vilemaw’s Lair', x: 'Units can’t move from here to base.' },
  gate: { n: 'Void Gate', x: 'Spells and abilities deal 1 bonus damage to units here.' },
  fort: { n: 'Fortified Position', x: 'When its controller defends here, one of their units gains Shield 2 this combat.' },
  bar: { n: 'Back-Alley Bar', x: 'A unit that moves from here gets +1 Might this turn.' },
  warrens: { n: 'Zaun Warrens', x: 'When you conquer here, discard 1, then draw 1.' },
  sigil: { n: 'Sigil of the Storm', x: 'When you conquer here, recycle one of your runes.' },
  grove: { n: 'Grove of the God-Willow', x: 'Draw 1 when held. No effect this turn.' },
  peak: { n: 'Targon’s Peak', x: 'Readies 2 runes at end of turn when conquered. Too late to help.' },
  altar: { n: 'Altar to Unity', x: 'Plays a Recruit when held. No effect this turn.' }
};

// Cards from the later sets: key | name | set | type and speed | domain | Energy | Power | Might | keywords | text
`
ahri|Ahri, Inquisitive|sfd|u|m|3|1|3||When attacking or defending, give an enemy unit here -2 Might this turn (minimum 1).
ram|Battering Ram|sfd|u|f|5|0|5||Costs 1 less Energy for each card you’ve played this turn (minimum 1).
cadet|Blast Corps Cadet|sfd|u|f|2|0|2||When played, you may pay 1 Energy and 1 Fury to deal 2 to a unit at a battlefield.
corrupt|Corrupt Enforcer|sfd|u|h|3|1|4||When it moves to a battlefield, discard 1. When it wins a combat, draw 1.
dauntless|Dauntless Vanguard|sfd|u|b|4|1|4||May be played to an occupied enemy battlefield.
drakehound|Eager Drakehound|sfd|u|f|3|1|3||Enters ready.
faeporter|Fae Porter|sfd|u|h|4|0|4||When it moves to a battlefield, you may pay 1 Chaos to move a unit you control there too.
fiora|Fiora, Peerless|sfd|u|b|3|1|3||When attacking or defending one on one, double her Might this combat.
frostcub|Frostcoat Cub|sfd|u|m|3|0|3||When played, you may pay 1 Mind to give a unit -2 Might this turn.
gemjam|Gem Jammer|sfd|u|f|2|0|2||When played, give a unit Ganking this turn.
harpoon|Harpoon Squad|sfd|u|h|4|0|4||When it moves from a battlefield, +2 Might this turn.
warmonger|Ancient Warmonger|sfd|u|h|5|0|4|accel|Has Assault equal to the number of enemy units here.
navori|Navori Scout|sfd|u|c|4|0|4||Deflect.
duelist|Laurent Duelist|sfd|u|o|4|0|3|assault2|
bladekeeper|Laurent Bladekeeper|sfd|u|b|3|0|3|gank|
lucian|Lucian, Gunslinger|sfd|u|f|3|0|2|assault1|When attacking, deal damage equal to his Assault to an enemy unit here.
sandshifter|Sandshifter|sfd|u|o|5|2|6||When played, kill an enemy unit with 3 Might or less.
seamonkey|Sea Monkey|sfd|u|b|2|0|2||When played, you may pay 1 Energy to buff it.
sivir|Sivir, Mercenary|sfd|u|h|4|1|4|accel|If you’ve spent 2 or more Power this turn, she has +2 Might and Ganking.
ramhound|Trusty Ramhound|sfd|u|o|2|0|2||+1 Might while you have another unit here.
undertitan|Undertitan|sfd|u|o|6|1|5||When played, give your other units +2 Might this turn.
xinzhao|Xin Zhao, Vigilant|sfd|u|o|3|1|4|tank|Enters ready if you have two or more other units in your base.
draven|Draven, Audacious|sfd|u|h|6|1|6||Deflect. The first time he wins a combat each turn, score 1 point. If he dies in combat, the opponent scores 1 point.
windsinger|Windsinger|sfd|u|h|2|0|1||When played, you may return another unit with 3 Might or less at a battlefield to its owner’s hand.
simian|Simian Ancestor|sfd|u|c|5|1|5||When you buff it, ready it.
odds|Against the Odds|sfd|sR|f|2|0|||Give a friendly unit at a battlefield +2 Might this turn for each enemy unit there.
defiant|Defiant Dance|sfd|sR|ch|1|1|||Give a unit +2 Might this turn and another unit -2 Might this turn.
deathgrip|Deathgrip|sfd|sR|o|2|0|||Kill a friendly unit. Give another friendly unit its Might this turn. Draw 1.
hunt|On the Hunt|sfd|s|bh|1|2|||Ready your units. Main phase only.
punch|Punch First|sfd|sA|b|1|2|||Give a unit +5 Might this turn.
rally|Rally the Troops|sfd|sA|o|2|0|||Each friendly unit you play this turn is buffed. Draw 1.
garenr|Garen, Rugged|ogs|u|b|6|1|5|assault2 shield2|
garenc|Garen, Commander|ogs|u|o|6|1|5||Other friendly units here have +1 Might.
yihoned|Master Yi, Honed|ogs|u|b|7|1|6|gank|Enters ready.
tibbers|Tibbers|ogs|u|fh|8|2|7||When played, deal 3 to all units at battlefields.
zephyr|Zephyr Sage|ogs|u|c|6|1|6|shield1|
attendant|Vanguard Attendant|ogs|u|o|6|1|5||Enters ready.
power|Blast of Power|ogs|sA|o|6|1|||Kill a unit at a battlefield.
spark|Final Spark|ogs|sA|mo|8|0|||Deal 8 to a unit.
firestorm|Firestorm|ogs|s|f|6|1|||Deal 3 to all enemy units at a battlefield. Main phase only.
flash|Flash|ogs|sR|h|2|0|||Move up to 2 friendly units to base.
gduel|Gentlemen’s Duel|ogs|sA|b|6|1|||Give a friendly unit +3 Might this turn. It and an enemy unit deal damage equal to their Might to each other.
incinerate|Incinerate|ogs|sA|f|2|0|||Deal 2 to a unit at a battlefield.
decisive|Decisive Strike|ogs|sA|bo|5|1|||Give your units +2 Might this turn.
kingpin|Arena Kingpin|unl|u|f|5|0|3||Enters ready. Exhaust it: give a unit +3 Might this turn (main phase only).
pigeons|Crimson Pigeons|unl|u|o|3|0|3||+2 Might while attacking with another unit.
crescentg|Crescent Guardian|unl|u|h|4|0|4||If you’ve played a spell this turn, you may pay 1 Chaos to have it enter ready.
wildclaw|Alpha Wildclaw|unl|u|c|6|2|7|tank|Protects your weaker units here from being chosen.
challenger|Imposing Challenger|unl|u|b|5|0|5||When it moves, you may move a weaker enemy unit here to a different battlefield.
faefolk|Irresistible Faefolk|unl|u|b|2|0|1||When it moves to a battlefield, you may move an enemy unit there.
vox|Inviolus Vox|unl|u|f|8|2|8||When it conquers, give a friendly unit +8 Might this turn.
mouser|Mutated Mouser|unl|u|c|2|0|1|shield2 tank|
combatant|Towering Combatant|unl|u|b|4|0|3|shield2 tank|
pairofant|Towering Pairofant|unl|u|f|6|0|6|assault1|Enters ready if a unit died this turn.
neophyte|Prepared Neophyte|unl|u|f|3|0|1||+4 Might if you’ve spent 4 or more Energy on one spell this turn.
revna|Revna the Lorekeeper|unl|u|f|7|1|7|gank|When you spend 4 or more Energy on a spell, ready her.
rengar|Rengar, Unseen|unl|u|f|4|1|4|accel assault2 gank|Deflect.
sharkling|Sharkling|unl|u|f|3|0|1|accel assault4|
monch|Monch|unl|u|c|6|0|6||If the opponent controls a stunned unit, costs 2 less Energy and enters ready.
sinister|Sinister Poro|unl|u|h|2|1|1||When attacking, you may pay 1 Energy to move an enemy unit here to its base.
centaur|Spectral Centaur|unl|u|m|6|0|5||When another friendly unit dies, +2 Might this turn.
vihot|Vi, Hotheaded|unl|u|f|4|0|3||Deflect. 2 Energy and 1 Fury: double her Might this turn (main phase only).
vexm|Vex, Mocking|unl|u|c|5|1|5|shield1 tank|When you stun an enemy unit at a battlefield, you may move her there.
yuumi|Yuumi, Magical Cat|unl|u|c|3|1|1||When attacking or defending, give another of your units here +3 Might and Tank this turn.
galio|Galio, Indefatigable|unl|u|o|3|1|6|tank|Deflect. Deals no combat damage.
moonlight|Moonlight Affliction|unl|sR|m|7|0|||Give a unit -10 Might this turn.
crescent|Crescent Strike|unl|sA|m|3|1|||Deal 4 to an enemy unit at a battlefield and 1 to each other enemy unit there.
heroic|Heroic Charge|unl|sA|o|3|0|||Give a friendly unit +1 Might this turn and stun an enemy unit at its location.
isolate|Isolate|unl|s|h|2|0|||Move an enemy unit from a battlefield to its base. If that leaves one enemy unit there, draw 1. Main phase only.
soul|Soul Harvest|unl|s|o|2|1|||Kill a unit with 3 Might or less at a battlefield. Main phase only.
vaultb|Vault Breaker|unl|sA|f|1|1|||Give a unit Assault 2 and Ganking this turn.
voida|Void Assault|unl|s|bh|2|1|||Move a friendly unit, then move an enemy unit. Main phase only.
starx|Star-Crossed|unl|sR|h|3|1|||Return a friendly unit and an enemy unit to their owners’ hands.
clash|Clash of Giants|unl|s|b|6|2|||Two units deal damage equal to their Might to each other. Main phase only.
wolfamb|Ambessa, The Wolf|ven|u|b|4|0|4||Empower (3 Energy, 1 Body): +3 Might, and she takes no damage outside combat.
ambessa|Ambessa, Respected and Feared|ven|u|o|5|0|5||Empower (1 Energy, 2 Order): Assault 2, and when attacking, kill a weaker enemy unit here.
reaper|Baccai Reaper|ven|u|f|3|1|4||When attacking, you may pay 1 Fury for Assault 2 this turn.
brutal|Brutal Hunter|ven|u|b|3|1|4||Empower (3 Energy): +2 Might and Ganking.
lifeblade|Kinkou Lifeblade|ven|u|h|4|0|4||Empower (2 Energy): +1 Might and Ganking.
kayle|Kayle, Justified|ven|u|o|3|0|3||Empower (3 Energy), up to three times: +2 Might each time. Ganking at three.
sunhawk|Solari Sunhawk|ven|u|o|3|0|3||Empower (2 Energy): +1 Might and Deflect 2.
shadowf|Shadow Fiend|ven|u|f|2|0|2||Empower (2 Energy, 1 Fury): Assault 3.
punching|Punching Poro|ven|u|f|2|0|2||Empower (discard 1): +1 Might.
steelpaws|Steel Paws|ven|u|c|1|0|0||Deflect. Empower (7 Energy): +7 Might.
escaped|Escaped Grayback|ven|u|o|3|0|3||Empower (kill a friendly unit): +2 Might.
akalis|Akali, Silent|ven|u|c|4|1|4||When she moves to a battlefield, +2 Might this turn. Can’t be chosen by enemies outside combat.
akalid|Akali, Deadly Weapon|ven|u|f|3|0|3||When she moves, you may deal 1 to a unit at a battlefield she left or reached. Empower (2 Energy, 1 Fury): +1 Might, and deal 2 instead.
surfer|Dune Surfer|ven|u|f|3|0|3||Ignores Tank when assigning combat damage here.
clouddrake|Cloud Drake|ven|u|m|6|0|5||When played, draw 1.
horns|Horns of the Dragon|ven|u|o|6|0|6|tank|
hungry|Hungry Wolf|ven|u|o|4|0|4||1 Order: ready it and +1 Might this turn. Once each turn, after you’ve chosen an enemy unit (main phase only).
twilight|Twilight Reveler|ven|u|f|3|0|3||When attacking, ready another friendly unit.
fretful|Fretful Feline|ven|u|b|6|0|5||When it becomes ready, +2 Might this turn.
gangplank|Gangplank, Naval|ven|u|b|6|0|6||Empower (2 Body): shrugs off stuns, returns and Might loss. Not Empowered now.
jayce|Jayce, Hammer in Hand|ven|u|b|4|1|5||When he becomes ready, choose Assault 2 or Ganking for this turn.
renb|Renekton, Brute|ven|u|b|5|0|4||1 Energy: +1 Might this turn (main phase only). At 10 Might he is Empowered and has Ganking.
renr|Renekton, Rage Fueled|ven|u|f|6|0|6|accel|When attacking, if you control 4 or fewer runes, deal 2 to all enemy units here.
oceand|Ocean Drake|ven|u|h|8|2|7||May be played to an open battlefield. When played, you may return a non-Dragon unit to its owner’s hand.
witness|Mournful Witness|ven|u|c|2|0|2||After a combat it was in, it becomes Empowered: +2 Might.
reluctant|Reluctant Leader|ven|u|o|4|1|3||When you play another unit, +2 Might this turn.
musicians|Field Musicians|ven|u|c|4|0|3||When played, give a unit +3 Might this turn.
masa|Masa, Crashing Thunder|ven|u|o|4|0|4||When played, you may pay 1 Order to stun an enemy unit at a battlefield.
roar|Guttural Roar|ven|sA|b|2|0|||Give a unit +2 Might this turn, or +4 if it’s Empowered.
mesmerize|Mesmerize|ven|sR|m|1|1|||Return a friendly unit to its owner’s hand, or give an enemy unit -2 Might this turn.
rampage|Rampage|ven|s|b|3|0|||A friendly unit and an enemy unit deal damage equal to their Might to each other. Pay 1 Body more: yours gets +2 Might first. Main phase only.
ruthless|Ruthless Strike|ven|sA|f|3|0|||Deal 3 to a unit at a battlefield, or 5 if you also discard 1.
shock|Shock Blast|ven|sA|m|3|1|||Deal 4 to a unit at a battlefield. Costs 2 less Energy if you control something Empowered.
bloodscent|Bloodscent Swarm|rad|u|b|8|2|8||Costs 2 less Energy for each battlefield you’ve conquered this turn.
negotiator|Suave Negotiator|rad|u|h|3|0|3||When played, both players draw 1.
ekkoi|Ekko, Ingenious|rad|u|m|3|0|4|gank|To play him, return a friendly unit to its owner’s hand.
warscout|War Scout|rad|u|f|3|0|2|accel|When played, give a unit +2 Might this turn.
herald|Herald of the Emperor|rad|u|o|5|0|3||When played, a friendly unit’s base Might becomes 5 this turn.
lulu|Lulu, Whimsical|rad|u|h|3|0|3||When she moves, another unit’s base Might may become 4 this turn.
riptide|Riptide Mage|rad|u|m|4|1|3|accel|When played, give an enemy unit -3 Might this turn.
survivor|Staunch Survivor|rad|u|b|2|1|2|assault2 shield2|
ferryman|Stoic Ferryman|rad|u|c|4|0|2|shield3|When played to a battlefield, you may move another unit you control here to your base.
wrath|Wrath of the Freljord|rad|u|b|9|0|7|shield3|Enters ready.
graves|Graves, Blasting Through|rad|u|b|5|1|4||When attacking or defending, deal damage equal to his Might to all enemy units here. Deals no combat damage.
sett|Sett, Kingpin|rad|u|o|4|1|5|tank|+1 Might for each buffed friendly unit at his battlefield.
jarvan|Jarvan IV, Royal Heir|rad|u|o|7|1|7|assault1 tank|When attacking, you may move a unit you control to his battlefield.
firebrand|Firebrand Raider|rad|u|f|6|1|6||Enters ready. When played, ready all enemy units. Other units enter ready.
avian|Iridescent Avian|rad|u|c|3|0|3||Exhaust it: buff a unit. If it’s already buffed, +2 Might this turn instead (main phase only).
tusker|Armored Tusker|rad|u|b|6|1|4|shield3 tank|When it moves, you may deal damage equal to its Shield to a unit at a battlefield.
brawl|Brawl|rad|sA|f|3|1|||Give a unit Assault equal to its Might this turn.
cataclysm|Cataclysm|rad|s|b|4|1|||Move a friendly unit to an occupied enemy battlefield. Main phase only.
highnote|High Note|rad|sR|m|3|0|||Give a unit -1 Might this turn for each exhausted unit you control.
kiburst|Ki Burst|rad|sA|c|1|0|||Exhaust a friendly unit to stun a unit.
parallel|Parallel Convergence|rad|s|m|2|1|||Return a friendly unit to its owner’s hand to deal 5 to a unit at a battlefield. Main phase only.
caress|Last Caress|rad|sR|bh|2|0|||The next unit you play this turn can be played to any battlefield, and is buffed.
realm|Realm of Death|rad|s|fo|2|1|||Give an enemy unit -2 and a friendly unit +2 Might this turn. They deal damage equal to their Might to each other. Main phase only.
ntofo|Ntofo Strikes|rad|sA|cb|2|1|||Give a friendly unit Shield 2 this turn, then deal damage equal to its Shield to an enemy unit.
pakaa|Pakaa Cub|ogn|u|b|3|0|3||
teemo|Teemo, Scout|ogn|u|h|2|0|1||When played, +3 Might this turn.
tideturner|Tideturner|ogn|u|h|2|0|2||When played, you may swap places with a friendly unit somewhere else.
emberm|Ember Monk|ogn|u|h|4|0|4||When you play a card from Hidden, +2 Might this turn.
marai|Mischievous Marai|unl|u|f|2|0|2||When played to a battlefield, deal 2 to an enemy unit here.
pyke|Pyke, Dockside Butcher|unl|u|f|3|0|2|gank|You may pay 1 Fury more. If you do, when played, ready him and give him +2 Might this turn.
evelynn|Evelynn, Entrancing|unl|u|h|2|0|2|backline|When played from facedown on your turn, you may move an enemy unit from somewhere else to her battlefield.
kennen|Kennen, Keeper of Balance|ven|u|o|3|0|2||When played or attacking, you may pay 2 Energy to stun a unit. +2 Might while a stunned enemy is here.
elnuk|Elnuk Herd|rad|u|b|6|0|5||When played, give another friendly unit +3 Might this turn. If it was facedown, it is then recycled.
companion|Momentary Companion|rad|u|h|4|0|4||Temporary if played on the opponent’s turn.
block|Block|ogn|sA|c|2|0|||Give a unit Shield 3 and Tank this turn.
facebreaker|Facebreaker|ogn|sA|o|2|0|||Stun a friendly unit and an enemy unit at the same battlefield.
spritecall|Sprite Call|ogn|sA|m|3|0|||Play a ready 3 Might Sprite.
united|Stand United|ogn|sA|c|3|0|||Buff a friendly unit. Your buffs give 1 more Might this turn.
storm|Sudden Storm|sfd|sA|f|3|0|||Deal 2 to a unit at a battlefield, or 4 if it’s attacking.
wages|Wages of Pain|sfd|sA|m|3|0|||Deal 3 to a unit at a battlefield.
switcheroo|Switcheroo|sfd|sA|h|2|2|||Swap the Might of two units at the same battlefield this turn.
bushwhack|Bushwhack|sfd|s|f|2|1|||Units you play this turn enter ready. Main phase only.
backoff|Back Off|unl|sA|c|3|0|||Stun a unit. Draw 1 if you played this from your hand.
resonating|Resonating Strike|ven|sR|c|2|1|||Move a unit you control to a battlefield you control and give it +2 Might this turn.
demon|Demon Shade|rad|s|h|3|0|||Move a friendly unit to an open battlefield. If there isn’t one, give it Ganking this turn. Main phase only.
`.trim().split('\n').forEach(l => {
  const [key, n, s, t, d, e, p, m, k, x] = l.trim().split('|'), c = { n, s, t: t[0], d, e: +e, x };
  if (+p) c.p = +p; if (m) c.m = +m; if (t[1]) c.sp = t[1];
  if (k) c.k = Object.fromEntries(k.split(' ').map(w => { const [, a, b] = /^([a-z]+)(\d*)$/.exec(w); return [a, +b || 1]; }));
  CARDS[key] = c;
});
`
ahri anivia akalis akalid ambessa wolfamb darius draven ekkoi fiora galio gangplank garenc garenr graves jarvan jayce jinx kayle kayn leona lucian lulu mf renb renr rengar sett sivir taric tibbers trynd vayne vexm vi vihot warwick xinzhao yasuo yihoned yuumi teemo pyke evelynn kennen
`.trim().split(' ').forEach(c => CARDS[c].ch = 1); // Champions
for (const c of 'pakaa teemo tideturner marai pyke evelynn kennen elnuk companion block facebreaker spritecall united storm wages switcheroo bushwhack backoff resonating demon fae blade'.split(' ')) CARDS[c].hide = 1;
for (const c of ['mech']) CARDS[c].tag = 'mech';
for (const c of ['oceand', 'clouddrake']) CARDS[c].tag = 'dragon';

Object.assign(LEGENDS, {
  exile: { n: 'The Exile', w: 'Riven', d: 'ch', x: 'Units you play to battlefields you control enter ready.' },
  pridestalk: { n: 'Pridestalker', w: 'Rengar', d: 'fb', x: 'When you play a unit, give a unit +1 Might this turn.' },
  piltover: { n: 'Piltover Enforcer', w: 'Vi', d: 'fo', x: 'When you conquer with 3 or more excess damage, you may exhaust this to ready a unit.' },
  scorn: { n: 'Scorn of the Moon', w: 'Diana', d: 'mh', x: 'Exhaust: gain 1 Energy that can only be spent during showdowns.' },
  bloom: { n: 'Bashful Bloom', w: 'Lillia', d: 'cm', x: '4 Energy, exhaust: play a ready 3 Might Sprite. Costs 1 less for each Temporary unit you have.' },
  ripper: { n: 'Bloodharbor Ripper', w: 'Pyke', d: 'fh', x: '1 Energy, exhaust: return a friendly unit at a battlefield to its owner’s hand.' },
  matriarch: { n: 'Matriarch of War', w: 'Ambessa', d: 'bo', emp: 1, x: 'When you empower something else, empower this. Disempower it, 1 Power, exhaust: ready a unit.' },
  soulr: { n: 'Soul’s Reflection', w: 'Mel', d: 'mh', emp: 1, x: 'When you empower something else, empower this. Disempower it, exhaust: give a unit at a battlefield -2 Might this turn.' },
  assassin: { n: 'Rogue Assassin', w: 'Akali', d: 'fc', x: 'Empower (3 Energy, 1 Power). During a showdown, exhaust: move a friendly unit there to base. If this is Empowered, ready it.' },
  nazumah: { n: 'Pride of Nazumah', w: 'K’Sante', d: 'cb', x: '1 Energy, exhaust: a friendly unit gains Assault equal to its Shield this turn.' },
  // Used for opponents
  menace: { n: 'Mechanized Menace', w: 'Rumble', d: 'fm', x: 'Their Mechs have Shield 1.' },
  executioner: { n: 'Glorious Executioner', w: 'Draven', d: 'fh', x: 'Draws a card when they win a combat.' },
  yimaster: { n: 'Wuju Master', w: 'Master Yi', d: 'cb', },
  gloomist: { n: 'Gloomist', w: 'Vex', d: 'ch', x: 'Draws when they hold. No effect this turn.' },
  darkchild: { n: 'Dark Child', w: 'Annie', d: 'fh', x: 'Readies runes at the end of their turn. No effect this turn.' }
});
Object.assign(FIELDS, {
  rock: { n: 'Rockfall Path', s: 'sfd', x: 'Units can’t be played here.' },
  hall: { n: 'Hall of Legends', s: 'sfd', x: 'When you conquer here, you may pay 1 Energy to ready your legend.' },
  ahall: { n: 'Abandoned Hall', s: 'unl', x: 'When you play a spell, you may give one of your units here +1 Might this turn.' },
  waste: { n: 'Forbidding Waste', s: 'unl', x: 'A unit defending alone here has -2 Might.' },
  temple: { n: 'Kinkou Temple', s: 'ven', x: 'Units here with Tank have +1 Might.' },
  amphi: { n: 'Packed Amphitheater', s: 'rad', x: 'Champion units here have +1 Might.' },
  circle: { n: 'Hunters’ Circle', s: 'rad', x: 'The first unit you play here each turn costs 1 less Energy.' },
  hideout: { n: 'Firelights’ Hideout', s: 'rad', x: 'When you conquer here, the next unit you play this turn has Accelerate.' },
  durand: { n: 'Durand Memorial', s: 'rad', x: 'When its controller defends here, one of their units gains Tank this combat.' }
});

// Banned in Constructed (1v1 or 2v2), playriftbound.com/en-us/rules-hub, list dated 23 November 2026. dev/check.html refuses any of these.
const BANNED = ['Called Shot', 'Ekko, Recurrent', 'Draven, Vanquisher', 'Fight or Flight', 'Scrapheap', 'Stealthy Pursuer', 'Stacked Deck', 'Riven, Broken Blade', 'Zhonya’s Hourglass', 'Stellacorn Herder', 'Nocturne, Horrifying', 'Rhasa the Sunderer', 'Brynhir Thundersong', 'Dazzling Aurora', 'Baited Hook', 'The Arena’s Greatest', 'Aspirant’s Climb', 'The Dreaming Tree', 'Obelisk of Power', 'Reaver’s Row', 'Star Spring', 'Emperor’s Dais', 'Wuju Bladesman'];

// The Chosen Champion that sits beside each legend. Units among them are playable cards above; the rest only fill the Champion slot for now.
const CHAMPS = {
  unforgiven: 'yasuo', monk: 'c-leesin', bounty: 'mf', noxus: 'darius', voidd: 'c-kaisa', cannon: 'jinx', dawn: 'leona', arcane: 'c-viktor', fox: 'ahri', lady: 'c-lux', demacia: 'garenc',
  exile: 'c-riven', pridestalk: 'rengar', piltover: 'vi', scorn: 'c-diana', bloom: 'c-lillia', ripper: 'pyke', matriarch: 'wolfamb', soulr: 'c-mel', assassin: 'akalid', nazumah: 'c-ksante',
  menace: 'c-rumble', executioner: 'draven', yimaster: 'yihoned', gloomist: 'vexm', darkchild: 'c-annie'
};
const CHAMP_NAMES = {
  'c-leesin': 'Lee Sin, Ascetic', 'c-kaisa': 'Kai’Sa, Evolutionary', 'c-viktor': 'Viktor, Leader', 'c-lux': 'Lux, Illuminated', 'c-riven': 'Riven, Shattered', 'c-diana': 'Diana, No Longer Human',
  'c-lillia': 'Lillia, Protector of Dreams', 'c-mel': 'Mel, Newly Awakened', 'c-ksante': 'K’Sante, Dauntless', 'c-rumble': 'Rumble, Hotheaded', 'c-annie': 'Annie, Fiery'
};

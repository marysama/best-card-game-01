// Gilded Current — card pool, suits and the five river captains.
// Every card bends the river: its suit becomes the new Current.

export const SUITS = {
  ember: { name: "EMBER", icon: "♨", glyph: "✦", verb: "burns" },
  tide:  { name: "TIDE",  icon: "≋", glyph: "◠", verb: "drowns" },
  leaf:  { name: "LEAF",  icon: "❦", glyph: "❧", verb: "roots" },
  star:  { name: "STAR",  icon: "★", glyph: "✧", verb: "blinds" },
};
export const SUIT_KEYS = Object.keys(SUITS);

// kind: strike | guard | mend | draw | surge | hex | drain | nova
// power = headline number (damage / shield / healing), bonus = secondary.
export const CARDS = [
  // EMBER — raw damage, burns through shield
  { id: "cinder-spark",  suit: "ember", cost: 0, kind: "strike", power: 3,  name: "Cinder Spark",   art: "✹", text: "Deal <b>3</b> damage." },
  { id: "lantern-lash",  suit: "ember", cost: 1, kind: "strike", power: 6,  name: "Lantern Lash",   art: "♨", text: "Deal <b>6</b> damage." },
  { id: "furnace-oar",   suit: "ember", cost: 2, kind: "strike", power: 10, name: "Furnace Oar",    art: "♜", text: "Deal <b>10</b> damage." },
  { id: "pyre-barge",    suit: "ember", cost: 3, kind: "nova",   power: 13, name: "Pyre Barge",     art: "☀", rare: true, text: "Deal <b>13</b>. Ignores shield." },
  { id: "ash-veil",      suit: "ember", cost: 1, kind: "guard",  power: 6,  bonus: 2, name: "Ash Veil", art: "☁", text: "Gain <b>6</b> shield, deal <b>2</b>." },
  { id: "stoke",         suit: "ember", cost: 0, kind: "surge",  power: 1,  name: "Stoke the Coals", art: "♡", text: "Gain <b>1</b> energy." },
  { id: "wildfire-rite", suit: "ember", cost: 2, kind: "hex",    power: 4,  bonus: 3, name: "Wildfire Rite", art: "♞", text: "Deal <b>4</b>. Rival <b>Weak −3</b>." },

  // TIDE — draw, energy, momentum theft
  { id: "ripple-jab",    suit: "tide", cost: 0, kind: "strike", power: 2,  bonus: 1, name: "Ripple Jab",    art: "≋", text: "Deal <b>2</b>, draw <b>1</b> card." },
  { id: "undertow",      suit: "tide", cost: 1, kind: "strike", power: 5,  bonus: 1, name: "Undertow",      art: "◠", text: "Deal <b>5</b>, steal <b>1</b> momentum." },
  { id: "floodgate",     suit: "tide", cost: 2, kind: "strike", power: 9,  name: "Floodgate Slam", art: "♟", text: "Deal <b>9</b> damage." },
  { id: "moon-tide",     suit: "tide", cost: 2, kind: "draw",   power: 3,  name: "Moon-Tide Reading", art: "☾", rare: true, text: "Draw <b>3</b>, gain <b>1</b> energy.", bonus: 1 },
  { id: "mist-wall",     suit: "tide", cost: 1, kind: "guard",  power: 8,  name: "Mist Wall",      art: "☁", text: "Gain <b>8</b> shield." },
  { id: "second-current",suit: "tide", cost: 1, kind: "surge",  power: 2,  name: "Second Current", art: "↯", text: "Gain <b>2</b> energy." },
  { id: "drown-the-bell",suit: "tide", cost: 3, kind: "nova",   power: 11, bonus: 2, name: "Drown the Bell", art: "♔", rare: true, text: "Deal <b>11</b>, draw <b>2</b> cards." },

  // LEAF — healing, thick shield, drain
  { id: "thorn-prick",   suit: "leaf", cost: 0, kind: "drain",  power: 2,  name: "Thorn Prick",    art: "❦", text: "Deal <b>2</b>, heal <b>2</b>." },
  { id: "willow-spear",  suit: "leaf", cost: 1, kind: "strike", power: 6,  name: "Willow Spear",   art: "♠", text: "Deal <b>6</b> damage." },
  { id: "briar-hull",    suit: "leaf", cost: 1, kind: "guard",  power: 9,  name: "Briar Hull",     art: "❧", text: "Gain <b>9</b> shield." },
  { id: "ferrymans-rest",suit: "leaf", cost: 1, kind: "mend",   power: 7,  name: "Ferryman's Rest", art: "✿", text: "Heal <b>7</b>." },
  { id: "root-and-river",suit: "leaf", cost: 2, kind: "drain",  power: 7,  name: "Root & River",   art: "♣", text: "Deal <b>7</b>, heal <b>7</b>." },
  { id: "old-growth",    suit: "leaf", cost: 3, kind: "guard",  power: 16, bonus: 5, name: "Old Growth", art: "♜", rare: true, text: "Gain <b>16</b> shield, heal <b>5</b>." },
  { id: "seed-bomb",     suit: "leaf", cost: 2, kind: "strike", power: 8,  bonus: 3, name: "Seed Bomb", art: "✸", text: "Deal <b>8</b>, gain <b>3</b> shield." },

  // STAR — precision, combos, finishing
  { id: "glint",         suit: "star", cost: 0, kind: "strike", power: 3,  name: "Glint",          art: "✧", text: "Deal <b>3</b> damage." },
  { id: "comet-knife",   suit: "star", cost: 1, kind: "strike", power: 7,  name: "Comet Knife",    art: "★", text: "Deal <b>7</b> damage." },
  { id: "astrolabe",     suit: "star", cost: 1, kind: "draw",   power: 2,  name: "Astrolabe",      art: "◎", text: "Draw <b>2</b> cards." },
  { id: "eclipse",       suit: "star", cost: 2, kind: "hex",    power: 6,  bonus: 4, name: "Eclipse", art: "●", text: "Deal <b>6</b>. Rival <b>Weak −4</b>." },
  { id: "falling-star",  suit: "star", cost: 3, kind: "nova",   power: 15, name: "Falling Star",   art: "☄", rare: true, text: "Deal <b>15</b>. Ignores shield." },
  { id: "gilded-oath",   suit: "star", cost: 2, kind: "mend",   power: 6,  bonus: 6, name: "Gilded Oath", art: "♕", text: "Heal <b>6</b>, gain <b>6</b> shield." },
  { id: "nova-bloom",    suit: "star", cost: 2, kind: "surge",  power: 1,  bonus: 2, name: "Nova Bloom", art: "✺", text: "Gain <b>1</b> energy, draw <b>2</b>." },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The starting ferry-deck: a little of every suit so FLOW and BREAK both sing.
export const STARTER_DECK = [
  "cinder-spark", "lantern-lash", "lantern-lash", "stoke", "ash-veil",
  "ripple-jab", "undertow", "mist-wall", "second-current", "floodgate",
  "thorn-prick", "willow-spear", "briar-hull", "ferrymans-rest", "seed-bomb",
  "glint", "comet-knife", "astrolabe", "gilded-oath", "eclipse",
  "furnace-oar", "root-and-river",
];

// Five captains, rising HP, falling blunder rate, sharper decks.
export const CAPTAINS = [
  { name: "Pippa Lark", title: "Ferrygirl of the Shallows", face: "♟", hue: "#2f9e6e", hp: 26, dmg: 0.6, blunder: 0.38, energy: 3,
    deck: ["cinder-spark", "ripple-jab", "thorn-prick", "glint", "lantern-lash", "mist-wall", "willow-spear", "comet-knife", "briar-hull", "undertow"],
    lines: { start: "Mind the shallows, ferryman!", hurt: "Ouch! My good hat!", flow: "Hey — that's MY river!", win: "Told you. Shallows bite." } },
  { name: "Brother Anselm", title: "Bell-Keeper of the Ford", face: "♜", hue: "#7a4fd0", hp: 32, dmg: 0.72, blunder: 0.30, energy: 3,
    deck: ["lantern-lash", "mist-wall", "briar-hull", "eclipse", "floodgate", "ferrymans-rest", "comet-knife", "ash-veil", "astrolabe", "willow-spear", "undertow", "seed-bomb"],
    lines: { start: "The bell tolls for careless rowers.", hurt: "A crack in the bell…", flow: "The current obeys you?!", win: "The ford keeps its toll." } },
  { name: "Captain Vesper", title: "Keeper of the Ninth Lock", face: "♞", hue: "#c44d7a", hp: 38, dmg: 0.84, blunder: 0.22, energy: 4,
    deck: ["furnace-oar", "undertow", "eclipse", "root-and-river", "floodgate", "mist-wall", "comet-knife", "wildfire-rite", "gilded-oath", "second-current", "seed-bomb", "lantern-lash"],
    lines: { start: "Nine locks. Nobody passes the ninth.", hurt: "You dare scratch my lock-gate?", flow: "Impossible — the river turns for YOU?", win: "The ninth lock stays shut." } },
  { name: "The Gilded Widow", title: "Smuggler-Queen of the Bend", face: "♛", hue: "#d99a16", hp: 44, dmg: 0.94, blunder: 0.14, energy: 4,
    deck: ["pyre-barge", "drown-the-bell", "eclipse", "root-and-river", "furnace-oar", "old-growth", "comet-knife", "moon-tide", "wildfire-rite", "gilded-oath", "floodgate", "nova-bloom"],
    lines: { start: "Darling, everything on this river is mine.", hurt: "My gilding! You'll pay for that.", flow: "Stealing my current, are we?", win: "The bend keeps what it catches, darling." } },
  { name: "Old Man Current", title: "The River Itself, Wearing a Coat", face: "♚", hue: "#1fb6a6", hp: 52, dmg: 1.05, blunder: 0.06, energy: 5,
    deck: ["falling-star", "pyre-barge", "drown-the-bell", "old-growth", "eclipse", "root-and-river", "moon-tide", "furnace-oar", "wildfire-rite", "nova-bloom", "gilded-oath", "floodgate", "comet-knife"],
    lines: { start: "I have drowned a thousand ferrymen, child.", hurt: "…the river remembers that.", flow: "You flow WITH me. Interesting.", win: "The river always collects." } },
];

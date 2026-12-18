// Gilded Current — procedural SVG illustration. Every card gets its own
// little river scene (sky, celestial body, banks, water, suit motif),
// seeded by the card id so the art is stable. No image assets, no network.

const PALETTES = {
  ember: { sky: ["#3a1408", "#8a3410", "#ff7a3c"], glow: "#ffb37a", hill: "#2a0f06", water: "#ff9a5c", motif: "#ffd166" },
  tide:  { sky: ["#04222b", "#0b5563", "#2fd4c4"], glow: "#a9f2ea", hill: "#06202a", water: "#2fd4c4", motif: "#d8fff8" },
  leaf:  { sky: ["#0a2410", "#1d5c2a", "#7ee081"], glow: "#c6f5c6", hill: "#0a2010", water: "#8fe8a8", motif: "#eaffd9" },
  star:  { sky: ["#160f33", "#4a2f7a", "#ffd166"], glow: "#fff3c4", hill: "#140d2a", water: "#e8b64c", motif: "#fff6cf" },
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
const rnd = (id, salt) => hash(id + ":" + salt);

// A 120x72 illustrated scene per card.
export function cardArt(card) {
  const p = PALETTES[card.suit];
  const gid = `g-${card.id}`;
  const cx = 22 + rnd(card.id, "x") * 76;          // celestial body x
  const cy = 13 + rnd(card.id, "y") * 14;
  const r = 7 + rnd(card.id, "r") * 6;
  const peak = 30 + rnd(card.id, "p") * 12;         // far-bank peak height
  const lanterns = [0, 1, 2].map((i) => {
    const lx = 12 + rnd(card.id, "lx" + i) * 96, ly = 34 + rnd(card.id, "ly" + i) * 16;
    return `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="5.5" fill="${p.motif}" opacity=".28"/>
            <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="1.9" fill="${p.motif}"/>`;
  }).join("");
  const stars = card.suit === "star" || card.suit === "tide"
    ? [0, 1, 2, 3, 4, 5].map((i) =>
        `<circle cx="${(6 + rnd(card.id, "sx" + i) * 108).toFixed(1)}" cy="${(4 + rnd(card.id, "sy" + i) * 22).toFixed(1)}" r="${(0.7 + rnd(card.id, "sr" + i)).toFixed(2)}" fill="#fff" opacity=".85"/>`).join("")
    : "";
  const trees = card.suit === "leaf"
    ? [14, 96, 106].map((tx, i) =>
        `<path d="M${tx} 52 l5 -${13 + i * 3} l5 ${13 + i * 3} z" fill="${p.hill}"/><rect x="${tx + 4}" y="50" width="2.4" height="6" fill="${p.hill}"/>`).join("")
    : "";
  const flames = card.suit === "ember"
    ? [18, 100].map((fx, i) =>
        `<path d="M${fx} 54 q-5 -9 0 -17 q6 8 3 13 q4 -3 3 -8 q7 8 2 12 q-4 4 -8 0z" fill="${p.glow}" opacity="${0.85 - i * 0.2}"/>`).join("")
    : "";
  return `<svg class="art-svg" viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.sky[0]}"/><stop offset=".62" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/>
    </linearGradient></defs>
    <rect width="120" height="72" fill="url(#${gid})"/>${stars}
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.1).toFixed(1)}" fill="${p.glow}" opacity=".22"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.glow}"/>
    <path d="M0 52 L26 ${peak.toFixed(0)} L48 48 L72 ${(peak + 6).toFixed(0)} L96 46 L120 54 L120 72 L0 72 Z" fill="${p.hill}" opacity=".82"/>
    <path d="M0 60 Q20 54 40 60 T80 60 T120 60 L120 72 L0 72 Z" fill="${p.water}" opacity=".5"/>
    <path d="M0 65 Q20 60 40 65 T80 65 T120 65" fill="none" stroke="#fff" stroke-width="1.4" opacity=".55"/>
    <path d="M6 70 Q30 66 54 70 T114 70" fill="none" stroke="#fff" stroke-width="1.1" opacity=".35"/>
    ${trees}${flames}${lanterns}
    <text x="60" y="47" text-anchor="middle" font-size="30" fill="#fff" opacity=".95"
      style="text-shadow:0 2px 8px rgba(0,0,0,.5)">${card.art}</text>
  </svg>`;
}

// Distinct captain portraits: hat, face shadow, collar, emblem per captain.
const PORTRAITS = [
  { hat: "M28 34 Q50 12 72 34 L78 40 Q50 30 22 40 Z", emblem: "♟" },   // Pippa: wide ferry hat
  { hat: "M34 38 L38 14 L62 14 L66 38 Q50 30 34 38 Z", emblem: "♜" },   // Anselm: bell-keeper hood
  { hat: "M30 36 L50 10 L70 36 L62 30 L50 40 L38 30 Z", emblem: "♞" },  // Vesper: lock-keeper crown
  { hat: "M26 30 Q50 6 74 30 Q62 22 50 30 Q38 22 26 30Z", emblem: "♛" },// Widow: gilded veil
  { hat: "M24 34 Q50 4 76 34 L68 26 Q50 38 32 26 Z", emblem: "♚" },    // Old Man Current: wave crest
];
export function captainPortrait(cap, idx) {
  const shape = PORTRAITS[idx % PORTRAITS.length];
  return `<svg class="portrait-svg" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="${cap.hue}" opacity=".28"/>
    <path d="M14 100 Q18 74 50 72 Q82 74 86 100 Z" fill="#101c2c"/>
    <path d="M38 74 L50 88 L62 74 L58 100 L42 100 Z" fill="${cap.hue}"/>
    <ellipse cx="50" cy="52" rx="17" ry="20" fill="#f2d7b6"/>
    <circle cx="43.5" cy="50" r="2.2" fill="#1c1030"/><circle cx="56.5" cy="50" r="2.2" fill="#1c1030"/>
    <path d="M43 62 Q50 66 57 62" fill="none" stroke="#8a5c3a" stroke-width="2.2" stroke-linecap="round"/>
    <path d="${shape.hat}" fill="${cap.hue}" stroke="#ffe9a8" stroke-width="1.6"/>
    <text x="50" y="98" text-anchor="middle" font-size="15" fill="#ffe9a8">${shape.emblem}</text>
  </svg>`;
}
export function ferrymanPortrait() {
  return `<svg class="portrait-svg" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="#1fb6a6" opacity=".25"/>
    <path d="M14 100 Q18 74 50 72 Q82 74 86 100 Z" fill="#0b2e3a"/>
    <path d="M38 74 L50 88 L62 74 L58 100 L42 100 Z" fill="#e8b64c"/>
    <ellipse cx="50" cy="52" rx="17" ry="20" fill="#f2d7b6"/>
    <circle cx="43.5" cy="50" r="2.2" fill="#1c1030"/><circle cx="56.5" cy="50" r="2.2" fill="#1c1030"/>
    <path d="M43 62 Q50 67 57 62" fill="none" stroke="#8a5c3a" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M26 38 Q50 14 74 38 L80 44 Q50 34 20 44 Z" fill="#1d9e8f" stroke="#ffe9a8" stroke-width="1.6"/>
    <text x="50" y="98" text-anchor="middle" font-size="15" fill="#ffe9a8">⚓</text>
  </svg>`;
}

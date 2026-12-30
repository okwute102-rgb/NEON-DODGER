export const THEMES = [
  { name: "Cyber Cyan", primary: "#22d3ee", danger: "#f43f5e", bg1: "#111b33", bg2: "#060913" },
  { name: "Sunset Synth", primary: "#fb923c", danger: "#ec4899", bg1: "#2e1038", bg2: "#0f071a" },
  { name: "Matrix", primary: "#4ade80", danger: "#facc15", bg1: "#072615", bg2: "#020b06" },
  { name: "Gold VIP", primary: "#facc15", danger: "#ef4444", bg1: "#2b2108", bg2: "#0a0803" },
];

export const ACHIEVEMENTS = [
  { id: "lvl3", label: "Survivor (Lvl 3)" },
  { id: "lvl5", label: "Untouchable (Lvl 5)" },
  { id: "nearmiss", label: "Close Call" },
  { id: "shield", label: "Shield Breaker" },
  { id: "fever", label: "Overdrive!" },
];

export function applyTheme(theme) {
  const r = document.documentElement.style;
  r.setProperty("--primary", theme.primary);
  r.setProperty("--danger", theme.danger);
  r.setProperty("--bg1", theme.bg1);
  r.setProperty("--bg2", theme.bg2);
}

export function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

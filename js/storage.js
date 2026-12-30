const BEST_KEY = "dodger_best";
const THEME_KEY = "dodger_theme";
const BADGE_KEY = "dodger_badges";

export const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);
export const setBest = (v) => localStorage.setItem(BEST_KEY, String(v));

export const getThemeIndex = () => Number(localStorage.getItem(THEME_KEY) || 0);
export const setThemeIndex = (i) => localStorage.setItem(THEME_KEY, String(i));

export function getBadges() {
  try { return JSON.parse(localStorage.getItem(BADGE_KEY) || "[]"); }
  catch { return []; }
}

export function unlockBadge(id) {
  const list = getBadges();
  if (!list.includes(id)) {
    list.push(id);
    localStorage.setItem(BADGE_KEY, JSON.stringify(list));
    return true;
  }
  return false;
}

// Save system: localStorage (works offline, in browser + Capacitor WebView).
const KEY = 'pee-adventure-save-v1';

export const defaultSave = () => ({
  unlocked: 1,            // highest level unlocked
  stars: {},              // levelId -> 1..3
  coins: 50,
  xp: 0,
  skin: 'classic',
  ownedSkins: ['classic'],
  achievements: [],
  dailyDone: '',
  dailyGift: '',          // YYYY-MM-DD of last daily challenge completion
  settings: { sound: true, music: true, quality: 'medium' },
});

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw) };
  } catch (e) { return defaultSave(); }
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage full/blocked */ }
}

export const SKINS = [
  { id: 'classic', name: 'Classic Hero', price: 0, shirt: 0xff7b2e, pants: 0x1e5aa8, cap: 0x2e86ff },
  { id: 'sunny', name: 'Sunny Splash', price: 100, shirt: 0xffd93d, pants: 0xff8c42, cap: 0x2ed573 },
  { id: 'candy', name: 'Candy Pop', price: 200, shirt: 0xff6bce, pants: 0x8e44ad, cap: 0xffffff },
  { id: 'jungle', name: 'Jungle King', price: 350, shirt: 0x27ae60, pants: 0x6d4c2f, cap: 0xf39c12 },
  { id: 'astro', name: 'Astro Splash', price: 500, shirt: 0xecf0f1, pants: 0x7df9ff, cap: 0xff4757 },
  { id: 'royal', name: 'Royal Flush', price: 800, shirt: 0x8e44ad, pants: 0xffd700, cap: 0xffd700 },
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Splash!', desc: 'Complete your first level', test: s => Object.keys(s.stars).length >= 1 },
  { id: 'ten', name: 'Getting Wet', desc: 'Complete 10 levels', test: s => Object.keys(s.stars).length >= 10 },
  { id: 'fifty', name: 'Splash Master', desc: 'Complete 50 levels', test: s => Object.keys(s.stars).length >= 50 },
  { id: 'hundred', name: 'Legend of the Loo', desc: 'Complete all 100 levels', test: s => Object.keys(s.stars).length >= 100 },
  { id: 'stars30', name: 'Star Collector', desc: 'Earn 30 stars', test: s => Object.values(s.stars).reduce((a, b) => a + b, 0) >= 30 },
  { id: 'rich', name: 'Coin Splash', desc: 'Hold 500 coins', test: s => s.coins >= 500 },
  { id: 'daily', name: 'Daily Dasher', desc: 'Finish a Daily Challenge', test: s => !!s.dailyDone },
  { id: 'stylish', name: 'Stylish Splasher', desc: 'Own 3 skins', test: s => s.ownedSkins.length >= 3 },
];

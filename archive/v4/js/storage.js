// Settings and results live in this browser only (localStorage).
// Every access is guarded: private windows and blocked storage must not break the app.

const KEY = 'anzan-arena/v1';
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { data = {}; }

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable */ }
}

/** Saved settings merged over defaults; values of the wrong type are ignored. */
export function loadSettings(id, defaults) {
  const saved = data.settings?.[id] || {};
  const out = { ...defaults };
  for (const k of Object.keys(defaults)) {
    if (k in saved && typeof saved[k] === typeof defaults[k]) out[k] = saved[k];
  }
  return out;
}

export function saveSettings(id, s) {
  (data.settings ??= {})[id] = { ...s };
  persist();
}

export const getPref = (k, fallback) => data.prefs?.[k] ?? fallback;
export function setPref(k, v) {
  (data.prefs ??= {})[k] = v;
  persist();
}

const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => dayKey(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

/** Days in a row with at least one finished run. Shows 0 once a whole day is missed. */
export function dayStreak() {
  const st = data.streak || { last: '', count: 0, best: 0 };
  const alive = st.last === today() || st.last === yesterday();
  return { count: alive ? st.count : 0, best: st.best || 0, today: st.last === today() };
}

/** Called for every saved run. Announces a new streak day with a window event. */
function markDay() {
  const st = (data.streak ??= { last: '', count: 0, best: 0 });
  const t = today();
  if (st.last === t) return;
  const from = dayStreak().count;
  st.count = st.last === yesterday() ? st.count + 1 : 1;
  st.last = t;
  st.best = Math.max(st.best || 0, st.count);
  window.dispatchEvent(new CustomEvent('anzan:day-streak', { detail: { from, to: st.count, best: st.best } }));
}

/** Right answers in a row, across every event. A wrong answer resets it to 0. */
export function answerStreak() {
  const st = data.astreak || { count: 0, best: 0 };
  return { count: st.count || 0, best: st.best || 0 };
}

/** Count one answer. Announces the change with a window event; returns the new streak. */
export function recordAnswer(ok) {
  const st = (data.astreak ??= { count: 0, best: 0 });
  const from = st.count || 0;
  st.count = ok ? from + 1 : 0;
  st.best = Math.max(st.best || 0, st.count);
  persist();
  window.dispatchEvent(new CustomEvent('anzan:streak', { detail: { from, to: st.count, ok, best: st.best } }));
  return st.count;
}

export function addSession(id, entry) {
  markDay();
  const all = (data.sessions ??= {});
  const list = (all[id] ??= []);
  list.unshift(entry);
  if (list.length > 200) list.length = 200;
  persist();
}

export const sessions = id => data.sessions?.[id] || [];

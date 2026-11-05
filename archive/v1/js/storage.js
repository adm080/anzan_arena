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

export function addSession(id, entry) {
  const all = (data.sessions ??= {});
  const list = (all[id] ??= []);
  list.unshift(entry);
  if (list.length > 200) list.length = 200;
  persist();
}

export const sessions = id => data.sessions?.[id] || [];

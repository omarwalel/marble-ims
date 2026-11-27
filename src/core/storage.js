// طبقة التخزين: كل التعامل مع localStorage في مكان واحد
export const KEYS = {
  blocks: 'marble_blocks_v1',
  users: 'marble_users_v1',
  session: 'marble_session',
  lastBackup: 'lastbk',
  theme: 'marble_theme',
};

const safeGet = (k, fallback = '') => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fallback : v;
  } catch (e) {
    return fallback;
  }
};

const safeSet = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
};

export const storage = {
  getJSON(k, fallback) {
    try {
      return JSON.parse(safeGet(k, '')) || fallback;
    } catch (e) {
      return fallback;
    }
  },
  setJSON(k, v) {
    safeSet(k, JSON.stringify(v));
  },
  getString: safeGet,
  setString: safeSet,
};

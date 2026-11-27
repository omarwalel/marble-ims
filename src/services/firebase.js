// طبقة المزامنة السحابية: Firebase Realtime Database + دخول مجهول
// كل الأجهزة تقرأ وتكتب نفس القاعدة، فأي تغيير يظهر فورًا عند الكل.
// عند أي عطل في الاتصال يرجع التطبيق للوضع المحلي (localStorage) مع تنبيه واضح.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  getDatabase, ref, onValue, set, push, get, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';
import { FIREBASE_CONFIG } from '../config.js';
import { state } from '../core/store.js';
import { storage, KEYS } from '../core/storage.js';

let db = null;
let ready = false; // أول قراءة ناجحة من السحابة تمت
let syncing = 0; // عدد العمليات الجارية (لتجاهل الصدى أثناء الكتابة)
let onRefresh = null; // دالة تعيد رسم الواجهة عند وصول تحديث
let onStatus = null; // دالة تحدّث مؤشر الاتصال

export const isOnline = () => ready;

const toArr = obj => (obj ? Object.values(obj) : []);
const toObj = arr => {
  const o = {};
  arr.forEach(b => {
    if (b && b.code) o[b.code] = b;
  });
  return o;
};

const setStatus = (ok, text) => {
  if (onStatus) onStatus(ok, text);
};

// ترتيب ثابت: حسب كود البلوك ثم رقم الطولة
const sortData = () => {
  state.data.sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
};

const applyRemote = (blocks, users) => {
  if (blocks !== undefined) {
    state.data = toArr(blocks);
    sortData();
    storage.setJSON(KEYS.blocks, state.data); // كاش محلي للفتح السريع
  }
  if (users !== undefined) {
    state.users = toArr(users);
    storage.setJSON(KEYS.users, state.users);
    // إن كان المستخدم الحالي اتعدّل أو اتحذف من جهاز آخر، حدّث نسخته
    if (state.currentUser) {
      const fresh = state.users.find(u => u.id === state.currentUser.id);
      if (fresh && fresh.active) state.currentUser = fresh;
    }
  }
  if (onRefresh) onRefresh();
};

// رفع البيانات المحلية لقاعدة فاضية (أول مرة بعد الترقية)
const seedIfEmpty = async () => {
  const snap = await get(ref(db, 'blocks'));
  if (!snap.exists() && state.data.length) {
    await set(ref(db, 'blocks'), toObj(state.data));
  }
  const usnap = await get(ref(db, 'users'));
  if (!usnap.exists() && state.users.length) {
    const o = {};
    state.users.forEach(u => (o[u.id] = u));
    await set(ref(db, 'users'), o);
  }
};

export const initSync = async (refreshCb, statusCb) => {
  onRefresh = refreshCb;
  onStatus = statusCb;
  if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey) {
    setStatus(false, 'الوضع المحلي — البيانات على هذا الجهاز فقط');
    return false;
  }
  try {
    setStatus(false, 'جاري الاتصال بالسحابة...');
    const app = initializeApp(FIREBASE_CONFIG);
    const auth = getAuth(app);
    await signInAnonymously(auth);
    db = getDatabase(app);
    await seedIfEmpty();
    onValue(ref(db, 'blocks'), s => {
      syncing++;
      try {
        applyRemote(s.val(), undefined);
        if (!ready) {
          ready = true;
          setStatus(true, 'متصل — أي تغيير يظهر فورًا عند الكل');
        }
      } finally {
        syncing--;
      }
    });
    onValue(ref(db, 'users'), s => {
      syncing++;
      try {
        applyRemote(undefined, s.val());
      } finally {
        syncing--;
      }
    });
    return true;
  } catch (e) {
    console.warn('firebase sync failed, local mode', e);
    setStatus(false, 'أوفلاين — البيانات هتتحفظ على هذا الجهاز بس');
    return false;
  }
};

// حفظ كل البلوكات (تُستدعى من store.js مكان الحفظ المحلي القديم)
export const pushBlocks = async () => {
  storage.setJSON(KEYS.blocks, state.data); // كاش محلي دائمًا
  if (!db || !ready) return;
  try {
    await set(ref(db, 'blocks'), toObj(state.data));
  } catch (e) {
    console.warn('push blocks failed', e);
    setStatus(false, 'مشكلة اتصال — التغيير اتحفظ محليًا بس');
  }
};

export const pushUsers = async () => {
  storage.setJSON(KEYS.users, state.users);
  if (!db || !ready) return;
  try {
    const o = {};
    state.users.forEach(u => (o[u.id] = u));
    await set(ref(db, 'users'), o);
  } catch (e) {
    console.warn('push users failed', e);
  }
};

// سجل العمليات: مين عمل إيه وإمتى
export const logAction = (action, text, code) => {
  if (!db || !ready) return;
  try {
    push(ref(db, 'log'), {
      ts: serverTimestamp(),
      user: state.currentUser ? state.currentUser.username : 'زائر',
      action,
      code: code || '',
      text: String(text || '').slice(0, 200),
    });
  } catch (e) {}
};

export const watchLog = cb => {
  if (!db) return;
  onValue(ref(db, 'log'), s => {
    const v = s.val() || {};
    const rows = Object.entries(v)
      .map(([id, r]) => Object.assign({ id }, r))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .slice(0, 300);
    cb(rows);
  });
};

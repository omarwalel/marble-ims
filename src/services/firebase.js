// طبقة المزامنة السحابية: Firebase Realtime Database + حسابات حقيقية (Email/Password)
// التقسيم الأمني:
//   /public  — بيانات المنتج المصرّح بها للعميل (بدون أسعار ولا عملاء ولا ملاحظات): قراءة عامة
//   /blocks  — السجل الكامل بالأسعار وبيانات البيع: للبائعين المفعّلين فقط
//   /users   — ملفات المستخدمين (الأدوار والصلاحيات): المدير يقرا الكل والمستخدم يقرا نفسه
//   /log     — سجل العمليات: للبائعين المفعّلين فقط
// القواعد دي متطبقة على السيرفر نفسه (Realtime Database Rules) مش بس في الواجهة.
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, updatePassword,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  getDatabase, ref, onValue, set, push, get, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js';
import { FIREBASE_CONFIG } from '../config.js';
import { state } from '../core/store.js';
import { storage, KEYS } from '../core/storage.js';

let db = null;
let auth = null;
let ready = false; // أول قراءة ناجحة من السحابة تمت
let onRefresh = null;
let onStatus = null;
let onAuth = null; // (profile | null) — نتيجة فحص الجلسة
let privateWatchersOn = false;
let publicSynced = false;

// الجلسة مربوطة بفتحة المتصفح: كوكي مؤقت (من غير تاريخ انتهاء) بيتمسح لوحده لما المتصفح يتقفل،
// فأول ما يتفتح تاني بنلغي أي دخول محفوظ ونطلب تسجيل الدخول من جديد.
const SESSION_COOKIE = 'mims_session';
const sessionMarked = () => {
  try {
    return document.cookie.split('; ').indexOf(SESSION_COOKIE + '=1') !== -1;
  } catch (e) {
    return false;
  }
};
const markSession = () => {
  try {
    document.cookie = SESSION_COOKIE + '=1; path=/; SameSite=Lax';
  } catch (e) {}
};
const clearSessionMark = () => {
  try {
    document.cookie = SESSION_COOKIE + '=; path=/; SameSite=Lax; Max-Age=0';
  } catch (e) {}
};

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

// نسخة العميل من السجل: بيانات المنتج فقط — من غير سعر ولا عميل ولا إيصال ولا ملاحظات
const PUB_FIELDS = ['code', 'name', 'serial', 'raw', 'country', 'date', 'status', 'sold',
  'length', 'width', 'area', 'pieces', 'finish', 'bl', 'bw', 'bh', 'vol'];
const sanitize = b => {
  const p = {};
  PUB_FIELDS.forEach(k => {
    if (b[k] !== undefined && b[k] !== '') p[k] = b[k];
  });
  return p;
};

const sortData = () => {
  state.data.sort((a, b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
};

const applyBlocks = obj => {
  state.data = toArr(obj);
  sortData();
  storage.setJSON(KEYS.blocks, state.data);
  if (onRefresh) onRefresh();
};

const applyUsers = obj => {
  state.users = obj
    ? Object.entries(obj).map(([id, p]) => Object.assign({ id }, p))
    : [];
  storage.setJSON(KEYS.users, state.users);
  if (state.currentUser) {
    const fresh = state.users.find(u => u.id === state.currentUser.id);
    if (fresh) state.currentUser = fresh;
  }
  if (onRefresh) onRefresh();
};

const applyPublic = obj => {
  state.publicData = toArr(obj);
  if (onRefresh) onRefresh();
};

// المشاهدات الخاصة (بائع مفعّل فقط)
const startPrivateWatchers = () => {
  if (privateWatchersOn) return;
  privateWatchersOn = true;
  const prof0 = state.currentUser;
  onValue(ref(db, 'blocks'), s => {
    applyBlocks(s.val());
    if (!ready) {
      ready = true;
      setStatus(true, 'متصل — أي تغيير يظهر فورًا عند الكل');
    }
    // مزامنة أول مرة: كمّل أي ناقص في /public من السجل الكامل
    if (!publicSynced) {
      publicSynced = true;
      pushBlocks();
    }
  }, () => setStatus(false, 'مشكلة في قراءة السجل'));
  // قائمة المستخدمين كلها متاحة للمدير فقط (القواعد بتمنع غيره)
  if (prof0 && prof0.role === 'admin') {
    onValue(ref(db, 'users'), s => applyUsers(s.val()), () => {});
  }
};

// مراقبة /public دايمًا (حتى للزائر) عشان صفحة العميل تتحدث لحظيًا
const startPublicWatcher = () => {
  onValue(ref(db, 'public'), s => {
    applyPublic(s.val());
    if (!ready) {
      ready = true;
      setStatus(true, 'متصل');
    }
  }, err => {
    setStatus(false, 'أوفلاين — اتأكد من النت');
  });
};

export const initSync = async (refreshCb, statusCb, authCb) => {
  onRefresh = refreshCb;
  onStatus = statusCb;
  onAuth = authCb;
  if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey) {
    setStatus(false, 'الوضع المحلي — البيانات على هذا الجهاز فقط');
    if (onAuth) onAuth(null);
    return false;
  }
  try {
    const app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
    db = getDatabase(app);
    // متصفح اتقفل واتفتح تاني (مفيش كوكي جلسة): نمسح أي دخول محفوظ قبل ما نقرا الجلسة
    if (!sessionMarked()) {
      await signOut(auth).catch(() => {});
      clearSessionMark();
    }
    startPublicWatcher();
    onAuthStateChanged(auth, async user => {
      if (!user) {
        privateWatchersOn = false;
        state.currentUser = null;
        if (onAuth) onAuth(null);
        return;
      }
      // لازم يكون له ملف مفعّل في /users — أي حساب غريب يتطرد فورًا
      let prof = null;
      try {
        const snap = await get(ref(db, 'users/' + user.uid));
        prof = snap.val();
      } catch (e) {
        prof = null; // جلسة ميتة أو صلاحية مرفوضة — نعتبرها غير مسجّلة
      }
      if (!prof || prof.active === false) {
        clearSessionMark();
        await signOut(auth).catch(() => {});
        if (onAuth) onAuth(null, 'الحساب ده مش متفاعل في النظام — كلم المدير');
        return;
      }
      state.currentUser = Object.assign({ id: user.uid, email: user.email }, prof);
      startPrivateWatchers();
      if (onAuth) onAuth(state.currentUser);
    });
    return true;
  } catch (e) {
    console.warn('firebase init failed', e);
    setStatus(false, 'أوفلاين — اتأكد من النت');
    if (onAuth) onAuth(null);
    return false;
  }
};

// الدخول باسم مستخدم داخلي — من غير إيميلات حقيقية خالص: الاسم بيتحول لعنوان داخلي
const USER_DOMAIN = '@mims.app';
export const emailForUsername = u => (u || '').trim().toLowerCase().replace(/\s+/g, '.') + USER_DOMAIN;

export const loginUsername = async (username, pass) => {
  const cred = await signInWithEmailAndPassword(auth, emailForUsername(username), pass);
  markSession(); // الجلسة دي بتعيش لحد ما المتصفح يتقفل
  return cred;
};
export const logoutUser = async () => {
  clearSessionMark();
  await signOut(auth);
};

// تغيير كلمة المرور من جوّه التطبيق (إجباري أول دخول، ومتاح للمستخدم نفسه بعد كده)
export const changeMyPassword = async newPw => {
  await updatePassword(auth.currentUser, newPw);
  await set(ref(db, 'users/' + auth.currentUser.uid + '/mustChangePw'), false);
  if (state.currentUser) state.currentUser.mustChangePw = false;
};

// إضافة حساب بائع جديد من غير ما تسجّل خروج المدير (تطبيق ثانوي مؤقت)
export const createStaffUser = async (username, pass, profile) => {
  const email = emailForUsername(username);
  const secondary = initializeApp(FIREBASE_CONFIG, 'staff-' + Date.now());
  try {
    const sAuth = getAuth(secondary);
    const cred = await createUserWithEmailAndPassword(sAuth, email, pass);
    await set(ref(db, 'users/' + cred.user.uid), Object.assign({ email }, profile));
    await signOut(sAuth);
    return cred.user.uid;
  } finally {
    deleteApp(secondary).catch(() => {});
  }
};

// حفظ كل البلوكات: السجل الكامل (خاص) + نسخة العميل (عامة) — الحقول الحساسة مبتعدش عن /blocks
export const pushBlocks = async () => {
  storage.setJSON(KEYS.blocks, state.data);
  if (!db || !state.currentUser) return;
  try {
    await set(ref(db, 'blocks'), toObj(state.data));
    const pub = {};
    state.data.forEach(b => {
      if (b && b.code) pub[b.code] = sanitize(b);
    });
    await set(ref(db, 'public'), pub);
  } catch (e) {
    console.warn('push blocks failed', e);
    setStatus(false, 'مشكلة اتصال — التغيير اتحفظ محليًا بس');
  }
};

// ملفات المستخدمين: المدير بس اللي يقدر يكتبها (القواعد بتفرض ده على السيرفر)
export const pushUsers = async () => {
  storage.setJSON(KEYS.users, state.users);
  if (!db || !state.currentUser) return;
  try {
    const o = {};
    state.users.forEach(u => {
      if (u && u.id) {
        const { id, ...prof } = u;
        o[u.id] = prof;
      }
    });
    await set(ref(db, 'users'), o);
  } catch (e) {
    console.warn('push users failed', e);
  }
};

// سجل العمليات: مين عمل إيه وإمتى
export const logAction = (action, text, code) => {
  if (!db || !ready || !state.currentUser) return;
  try {
    push(ref(db, 'log'), {
      ts: serverTimestamp(),
      user: state.currentUser.name || state.currentUser.email || 'بائع',
      action,
      code: code || '',
      text: String(text || '').slice(0, 200),
    });
  } catch (e) {}
};

export const watchLog = cb => {
  if (!db || !state.currentUser) return;
  onValue(ref(db, 'log'), s => {
    const v = s.val() || {};
    const rows = Object.entries(v)
      .map(([id, r]) => Object.assign({ id }, r))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .slice(0, 300);
    cb(rows);
  });
};

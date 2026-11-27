// خدمة المستخدمين والصلاحيات: تشفير كلمات المرور، الجلسات، الأدوار
import { state, saveUsers } from '../core/store.js';
import { storage, KEYS } from '../core/storage.js';

const DEFAULT_PASSWORD = 'admin123';
const MIN_PASSWORD_LENGTH = 6;

const canHash = () =>
  typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function';

// تشفير SHA-256. في بيئة قديمة لا تدعم Web Crypto نحتفظ بالسلوك السابق حتى لا ينكسر التطبيق
export const hashPassword = async p => {
  if (!canHash()) return p;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
};

// المستخدم الافتراضي: اسم المستخدم admin وكلمة مرور افتراضية يجب تغييرها عند أول دخول
export const ensureSeedAdmin = async () => {
  if (state.users.length) return;
  state.users.push({
    id: 'u1',
    username: 'admin',
    password: await hashPassword(DEFAULT_PASSWORD),
    role: 'admin',
    active: true,
    perms: {},
    mustChangePassword: true,
  });
  saveUsers();
};

// النتيجة: {user} عند النجاح أو {error:'bad'|'disabled'}
export const verifyLogin = async (username, password) => {
  const u = state.users.find(x => x.username === username);
  if (!u) return { error: 'bad' };
  const hashed = await hashPassword(password);
  let ok = u.password === hashed;
  if (!ok && u.password === password) {
    // ترقية تلقائية: كلمة مرور مخزنة كنص عادي تُستبدل بالـ hash عند أول دخول ناجح
    ok = true;
    u.password = hashed;
    if (username === 'admin' && password === DEFAULT_PASSWORD) u.mustChangePassword = true;
    saveUsers();
  }
  if (!ok) return { error: 'bad' };
  if (!u.active) return { error: 'disabled' };
  return { user: u };
};

export const changePassword = async (user, newPassword) => {
  user.password = await hashPassword(newPassword);
  user.mustChangePassword = false;
  saveUsers();
};

export const validateNewPassword = p => {
  if (p.length < MIN_PASSWORD_LENGTH) return 'كلمة المرور لازم ' + MIN_PASSWORD_LENGTH + ' حروف على الأقل';
  if (p === DEFAULT_PASSWORD) return 'اختار كلمة مختلفة عن الافتراضية';
  return '';
};

export const hasPerm = p => {
  const CU = state.currentUser;
  return !!CU && CU.active && (CU.role === 'admin' || !!(CU.perms && CU.perms[p]));
};

export const roleLabel = r => (r === 'admin' ? 'مدير' : r === 'price_manager' ? 'مسؤول أسعار' : 'موظف');

export const getSessionUser = () => storage.getString(KEYS.session);
export const setSessionUser = u => storage.setString(KEYS.session, u || '');

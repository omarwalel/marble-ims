// خدمة الصلاحيات: الأدوار والفحص — الحسابات نفسها في Firebase Auth (خدمة firebase.js)
import { state } from '../core/store.js';
import { ROLE_DEF } from '../config.js';

export const hasPerm = p => {
  const CU = state.currentUser;
  if (!CU || CU.active === false) return false;
  if (CU.role === 'admin') return true;
  if (CU.perms && CU.perms[p]) return true;
  const def = ROLE_DEF[CU.role] || {};
  return !!def[p];
};

export const roleLabel = r =>
  r === 'admin' ? 'مدير' : r === 'price_manager' ? 'مسؤول أسعار' : 'موظف';

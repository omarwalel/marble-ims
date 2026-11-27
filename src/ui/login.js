// تسجيل الدخول والخروج وإجبار تغيير كلمة المرور الافتراضية عند أول استخدام
import { state } from '../core/store.js';
import { $, esc, msg } from '../core/utils.js';
import {
  hasPerm, roleLabel, verifyLogin, changePassword, validateNewPassword,
  getSessionUser, setSessionUser,
} from '../services/auth.js';
import { tab } from './tabs.js';
import { route } from './scan.js';

export const doLogin = async () => {
  const u = $('luUser').value.trim(), p = $('luPass').value;
  const r = await verifyLogin(u, p);
  if (r.error === 'bad') {
    $('luMsg').textContent = 'اسم المستخدم أو كلمة المرور غلط';
    return;
  }
  if (r.error === 'disabled') {
    $('luMsg').textContent = 'الحساب ده معطّل، كلم المدير';
    return;
  }
  state.currentUser = r.user;
  setSessionUser(u);
  $('loginOv').style.display = 'none';
  afterLogin();
  route();
};

export const logout = () => {
  state.currentUser = null;
  setSessionUser('');
  $('luUser').value = '';
  $('luPass').value = '';
  $('luMsg').textContent = '';
  $('fp').style.display = 'none';
  $('loginOv').style.display = 'flex';
};

// إظهار شاشة الدخول من العرض العام (زائر مسح QR)
export const showLogin = () => {
  $('loginOv').style.display = 'flex';
};

export const afterLogin = () => {
  const CU = state.currentUser;
  $('curUser').textContent = 'المستخدم: ' + esc(CU.username) + ' (' + roleLabel(CU.role) + ')';
  $('t1').style.display = hasPerm('addBlock') ? '' : 'none';
  $('t4').style.display = hasPerm('manageUsers') ? '' : 'none';
  if ($('t5')) $('t5').style.display = hasPerm('viewLog') ? '' : 'none';
  if ($('priceWrap')) $('priceWrap').classList.toggle('hide', !hasPerm('addPrice'));
  tab(hasPerm('addBlock') ? 1 : 2);
  if (CU.mustChangePassword) showForcePw();
};

export const autoLogin = () => {
  const u = getSessionUser();
  if (!u) return;
  const usr = state.users.find(x => x.username === u && x.active);
  if (usr) {
    state.currentUser = usr;
    $('loginOv').style.display = 'none';
    afterLogin();
  }
};

// نافذة إجبارية: لا يمكن إغلاقها قبل اختيار كلمة مرور جديدة
export const showForcePw = () => {
  $('fp1').value = '';
  $('fp2').value = '';
  $('fpMsg').textContent = '';
  $('fp').style.display = 'flex';
};

export const saveForcePw = async () => {
  const p1 = $('fp1').value, p2 = $('fp2').value;
  const invalid = validateNewPassword(p1);
  if (invalid) {
    $('fpMsg').textContent = invalid;
    return;
  }
  if (p1 !== p2) {
    $('fpMsg').textContent = 'كلمتا المرور مش متطابقتين';
    return;
  }
  await changePassword(state.currentUser, p1);
  $('fp').style.display = 'none';
  msg('m1', 'تم تغيير كلمة المرور بنجاح');
};

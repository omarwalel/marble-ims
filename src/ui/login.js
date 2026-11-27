// تسجيل الدخول والخروج — حسابات Firebase حقيقية (إيميل + كلمة مرور)
import { state } from '../core/store.js';
import { $, msg } from '../core/utils.js';
import { hasPerm, roleLabel } from '../services/auth.js';
import { loginEmail, logoutUser, sendReset } from '../services/firebase.js';
import { tab } from './tabs.js';
import { route } from './scan.js';
import { esc } from '../core/utils.js';

const authError = e => {
  const c = (e && e.code) || '';
  if (c.includes('too-many-requests')) return 'محاولات كتير غلط — استنى شوية وجرب تاني';
  if (c.includes('network')) return 'مشكلة في الاتصال — اتأكد من النت';
  return 'الإيميل أو كلمة المرور غلط';
};

export const doLogin = async () => {
  const email = $('luUser').value.trim(), pass = $('luPass').value;
  if (!email || !pass) {
    $('luMsg').textContent = 'اكتب الإيميل وكلمة المرور';
    return;
  }
  $('luMsg').textContent = 'جاري الدخول...';
  try {
    await loginEmail(email, pass);
    // نجاح الدخول بيكمّل لوحده عن طريق مراقب الجلسة في firebase.js (onAuth)
  } catch (e) {
    $('luMsg').textContent = authError(e);
  }
};

export const forgotPw = async () => {
  const email = $('luUser').value.trim();
  if (!email) {
    $('luMsg').textContent = 'اكتب إيميلك الأول وبعدين اضغط "نسيت كلمة المرور"';
    return;
  }
  try {
    await sendReset(email);
    $('luMsg').textContent = 'بعتنا لينك تعيين كلمة المرور على ' + email;
  } catch (e) {
    $('luMsg').textContent = authError(e);
  }
};

export const logout = async () => {
  try {
    await logoutUser();
  } catch (e) {}
  $('luUser').value = '';
  $('luPass').value = '';
  $('luMsg').textContent = '';
};

// إظهار شاشة الدخول (من صفحة العميل العامة أو بعد الخروج)
export const showLogin = () => {
  $('loginOv').style.display = 'flex';
};

export const hideLogin = () => {
  $('loginOv').style.display = 'none';
};

// تجهيز الواجهة بعد ما الجلسة تتأكد (يستدعيه مراقب الجلسة)
export const afterLogin = () => {
  const CU = state.currentUser;
  if (!CU) return;
  $('curUser').textContent = 'المستخدم: ' + esc(CU.name || CU.email || '') + ' (' + roleLabel(CU.role) + ')';
  $('t1').style.display = hasPerm('addBlock') ? '' : 'none';
  $('t4').style.display = hasPerm('manageUsers') ? '' : 'none';
  if ($('t5')) $('t5').style.display = hasPerm('viewLog') ? '' : 'none';
  if ($('priceWrap')) $('priceWrap').classList.toggle('hide', !hasPerm('addPrice'));
  tab(hasPerm('addBlock') ? 1 : 2);
};

// مراقب الجلسة بيستدعي ده لو مفيش حساب أو الحساب اترفض
export const afterLogout = notice => {
  $('curUser').textContent = '';
  if (notice) $('luMsg').textContent = notice;
  if (location.hash) {
    // زائر على رابط عميل: الصفحة العامة تظهر وفيها زرار دخول
    route();
  } else {
    showLogin();
  }
  msg('m1', '');
};

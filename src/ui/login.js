// تسجيل الدخول والخروج — اسم مستخدم + كلمة مرور من جوّه التطبيق (من غير إيميلات)
import { state } from '../core/store.js';
import { $, msg } from '../core/utils.js';
import { hasPerm, roleLabel } from '../services/auth.js';
import { loginUsername, logoutUser, changeMyPassword } from '../services/firebase.js';
import { tab } from './tabs.js';
import { route } from './scan.js';
import { esc } from '../core/utils.js';

const authError = e => {
  const c = (e && e.code) || '';
  if (c.includes('too-many-requests')) return 'محاولات كتير غلط — استنى شوية وجرب تاني';
  if (c.includes('network')) return 'مشكلة في الاتصال — اتأكد من النت';
  return 'اسم المستخدم أو كلمة المرور غلط، جرب تاني';
};

export const doLogin = async () => {
  const user = $('luUser').value.trim(), pass = $('luPass').value;
  if (!user || !pass) {
    $('luMsg').textContent = 'اكتب اسم المستخدم وكلمة المرور';
    return;
  }
  $('luMsg').textContent = 'جاري الدخول...';
  try {
    await loginUsername(user, pass);
    // نجاح الدخول بيكمّل لوحده عن طريق مراقب الجلسة في firebase.js (onAuth)
  } catch (e) {
    $('luMsg').textContent = authError(e);
  }
};

// تغيير كلمة المرور الإجباري (أول دخول) أو الاختياري
export const doChangePw = async () => {
  const p1 = $('pw1').value, p2 = $('pw2').value;
  if (p1.length < 6) {
    $('pwMsg').textContent = 'كلمة المرور لازم 6 حروف أو أرقام على الأقل';
    return;
  }
  if (p1 !== p2) {
    $('pwMsg').textContent = 'كلمتا المرور مش متطابقتين';
    return;
  }
  $('pwMsg').textContent = 'جاري التغيير...';
  try {
    await changeMyPassword(p1);
    $('pwOv').style.display = 'none';
    $('pw1').value = '';
    $('pw2').value = '';
    $('pwMsg').textContent = '';
    afterLogin();
    route();
  } catch (e) {
    $('pwMsg').textContent = authError(e);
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
  if (CU.mustChangePw) {
    // أول دخول بكلمة المرور الافتراضية: لازم يغيّرها قبل أي استخدام
    $('pwOv').style.display = 'flex';
    return;
  }
  const nm = CU.name || CU.email || '';
  $('curUser').textContent = nm + ' — ' + roleLabel(CU.role);
  if ($('curAv')) $('curAv').textContent = Array.from(String(nm))[0] || '';
  $('t1').style.display = hasPerm('addBlock') ? '' : 'none';
  $('t4').style.display = hasPerm('manageUsers') ? '' : 'none';
  if ($('t5')) $('t5').style.display = hasPerm('viewLog') ? '' : 'none';
  if ($('navAdm')) $('navAdm').style.display = hasPerm('viewLog') || hasPerm('manageUsers') ? '' : 'none';
  if ($('priceWrap')) $('priceWrap').classList.toggle('hide', !hasPerm('addPrice'));
  // حقول سعر الطولات تظهر بس للي عنده صلاحية الأسعار
  if ($('p1')) $('p1').classList.toggle('hidePrice', !hasPerm('addPrice'));
  tab(0);
};

// مراقب الجلسة بيستدعي ده لو مفيش حساب أو الحساب اترفض
export const afterLogout = notice => {
  $('curUser').textContent = '';
  if ($('curAv')) $('curAv').textContent = '';
  if (notice) $('luMsg').textContent = notice;
  // اقفل شاشة تغيير كلمة المرور لو كانت مفتوحة عشان متغطّيش الصفحة العامة أو شاشة الدخول
  const pw = $('pwOv');
  if (pw) pw.style.display = 'none';
  if ($('pw1')) $('pw1').value = '';
  if ($('pw2')) $('pw2').value = '';
  if (location.hash) {
    // زائر على رابط عميل: الصفحة العامة تظهر وفيها زرار دخول
    route();
  } else {
    showLogin();
  }
  msg('m1', '');
  if ($('p1')) $('p1').classList.add('hidePrice');
};

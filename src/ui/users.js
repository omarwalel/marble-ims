// شاشة إدارة المستخدمين: حسابات بائعين حقيقية بالإيميل (Firebase Auth) + أدوار وصلاحيات
// المستخدم الجديد بيوصله إيميل يعيّن كلمة المرور بنفسه — مفيش كلمات مرور بنكتبها أو نشوفها
import { state, saveUsers } from '../core/store.js';
import { $, esc } from '../core/utils.js';
import { PERMS, ROLE_DEF } from '../config.js';
import { roleLabel } from '../services/auth.js';
import { createStaffUser, sendReset } from '../services/firebase.js';

const userRows = () =>
  state.users.map(u =>
    '<tr><td>' + esc(u.name || '') + '<br><span dir="ltr" style="color:var(--mut);font-size:12px">' + esc(u.email || '') +
    '</span></td><td>' + roleLabel(u.role) + '</td><td>' + (u.active !== false ? 'مفعل' : 'معطل') +
    '</td><td><button class="btn sec" onclick="editUser(\'' + u.id + '\')">تعديل</button> ' +
    '<button class="btn sec" onclick="toggleUserActive(\'' + u.id + '\')">' + (u.active !== false ? 'تعطيل' : 'تفعيل') + '</button> ' +
    '<button class="btn sec" onclick="delUser(\'' + u.id + '\')">حذف</button></td></tr>'
  ).join('');

export const renderUsers = () => {
  $('utbl').innerHTML =
    '<tr><th>المستخدم</th><th>الدور</th><th>الحالة</th><th></th></tr>' + userRows();
};

let euId = null;

export const buildPerms = p => {
  $('uPerms').innerHTML =
    '<label>الصلاحيات</label><div class="grid" style="grid-template-columns:1fr 1fr">' +
    PERMS.map(([k, l]) =>
      '<label style="font-size:13px"><input type="checkbox" class="perm" value="' + k + '" ' +
      (p[k] ? 'checked' : '') + ' style="width:auto;display:inline-block;margin-left:6px">' + l + '</label>'
    ).join('') + '</div>';
};

export const applyRolePreset = () => buildPerms(ROLE_DEF[$('uRole').value] || {});

export const newUser = () => {
  euId = null;
  $('uoTitle').textContent = 'بائع جديد';
  $('uName').value = '';
  $('uName').disabled = false;
  $('uEmail').value = '';
  $('uEmail').disabled = false;
  $('uRole').value = 'employee';
  $('uActive').checked = true;
  buildPerms(ROLE_DEF.employee);
  $('uMsg').textContent = '';
  $('uo').style.display = 'flex';
};

export const editUser = id => {
  const u = state.users.find(x => x.id === id);
  if (!u) return;
  euId = id;
  $('uoTitle').textContent = 'تعديل مستخدم';
  $('uName').value = u.name || '';
  $('uName').disabled = false;
  $('uEmail').value = u.email || '';
  $('uEmail').disabled = true; // الإيميل هو الهوية في Firebase Auth — لا يتغير من هنا
  $('uRole').value = u.role;
  $('uActive').checked = u.active !== false;
  buildPerms(u.perms || {});
  $('uMsg').textContent = '';
  $('uo').style.display = 'flex';
};

const readPerms = () => {
  const perms = {};
  document.querySelectorAll('.perm:checked').forEach(c => (perms[c.value] = 1));
  return perms;
};

// كلمة مرور مؤقتة عشوائية للحساب الجديد — المستخدم بيستلم لينك إعادة تعيين ويعيّن كلمته بنفسه
const tempPassword = () => {
  const a = new Uint8Array(9);
  crypto.getRandomValues(a);
  return 'Tmp-' + btoa(String.fromCharCode(...a)).replace(/[+/=]/g, 'x') + '!';
};

export const saveUser = async () => {
  const name = $('uName').value.trim(), email = $('uEmail').value.trim().toLowerCase();
  const role = $('uRole').value, active = $('uActive').checked;
  if (!name) {
    $('uMsg').textContent = 'اكتب اسم المستخدم';
    return;
  }
  if (!euId && !/^\S+@\S+\.\S+$/.test(email)) {
    $('uMsg').textContent = 'اكتب إيميل صحيح — هيوصله عليه لينك تعيين كلمة المرور';
    return;
  }
  if (!euId && state.users.some(x => (x.email || '').toLowerCase() === email)) {
    $('uMsg').textContent = 'الإيميل ده مسجل قبل كده';
    return;
  }
  const perms = readPerms();
  if (euId) {
    const u = state.users.find(x => x.id === euId);
    if (!u) return;
    u.name = name;
    u.role = role;
    u.active = active;
    u.perms = perms;
    if (state.currentUser && state.currentUser.id === euId) state.currentUser = u;
    saveUsers();
    renderUsers();
    $('uo').style.display = 'none';
    return;
  }
  // حساب جديد: يتعمل في Firebase Auth بكلمة مؤقتة عشوائية، وبعدين إيميل إعادة التعيين
  $('uMsg').textContent = 'جاري إنشاء الحساب...';
  try {
    const uid = await createStaffUser(email, tempPassword(), { name, role, active, perms });
    state.users.push(Object.assign({ id: uid, email }, { name, role, active, perms }));
    saveUsers();
    await sendReset(email);
    renderUsers();
    $('uo').style.display = 'none';
  } catch (e) {
    const c = (e && e.code) || '';
    $('uMsg').textContent = c.includes('email-already-in-use')
      ? 'الإيميل ده عنده حساب في Firebase قبل كده — بعته لينك إعادة تعيين من شاشة الدخول أو احذف حسابه من لوحة Firebase'
      : 'مقدرتش أعمل الحساب: ' + esc((e && e.message) || e);
  }
};

export const toggleUserActive = id => {
  if (id === state.currentUser.id) {
    alert('متقدرش تعطّل حسابك وانت داخل بيه');
    return;
  }
  const u = state.users.find(x => x.id === id);
  if (!u) return;
  u.active = u.active === false;
  saveUsers();
  renderUsers();
};

export const delUser = id => {
  if (id === state.currentUser.id) {
    alert('متقدرش تحذف حسابك وانت داخل بيه');
    return;
  }
  const u = state.users.find(x => x.id === id);
  if (!u) return;
  if (u.role === 'admin' && state.users.filter(x => x.role === 'admin' && x.active !== false).length <= 1) {
    alert('لازم يفضل مدير واحد مفعّل على الأقل');
    return;
  }
  if (!confirm('حذف المستخدم ' + (u.name || u.email) + '؟ هيفقد أي وصول للنظام فورًا.')) return;
  state.users = state.users.filter(x => x.id !== id);
  saveUsers();
  renderUsers();
};

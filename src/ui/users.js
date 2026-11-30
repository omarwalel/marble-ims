// شاشة إدارة المستخدمين: الأدمن يضيف بائع باسم مستخدم + كلمة مرور + دور — من غير إيميلات
// تحت الغطاء الحسابات حقيقية في Firebase Auth بعنوان داخلي، فالبيانات المقفولة مفيهاش ثغرة
import { state, saveUsers } from '../core/store.js';
import { $, esc } from '../core/utils.js';
import { PERMS, ROLE_DEF } from '../config.js';
import { roleLabel } from '../services/auth.js';
import { createStaffUser } from '../services/firebase.js';

const ucard = u => {
  const active = u.active !== false;
  return (
    '<div class="ucard' + (active ? '' : ' uc-off') + '"><div class="uc-top"><div class="uc-av" dir="ltr">' +
    esc((u.name || u.username || '?').trim().charAt(0).toUpperCase() || '?') + '</div><div class="uc-id"><b>' +
    esc(u.name || '') + '</b><div class="uc-un" dir="ltr">' + esc(u.username || '') + '</div></div>' +
    '<span class="chip fin">' + esc(roleLabel(u.role)) + '</span></div>' +
    '<div><span class="bdg ' + (active ? 'g' : 'r') + '">' + (active ? 'مفعل' : 'معطل') + '</span></div>' +
    '<div class="row" style="margin-top:0"><button class="btn sec sm" onclick="editUser(\'' + u.id + '\')">تعديل</button>' +
    '<button class="btn sec sm" onclick="toggleUserActive(\'' + u.id + '\')">' + (active ? 'تعطيل' : 'تفعيل') + '</button>' +
    '<button class="btn sec sm" onclick="delUser(\'' + u.id + '\')">حذف</button></div></div>'
  );
};

export const renderUsers = () => {
  $('ucards').innerHTML = state.users.map(ucard).join('') || '<div class="empty">مفيش مستخدمين</div>';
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
  $('uPass').value = '';
  $('uPass').parentElement.style.display = '';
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
  $('uName').disabled = true; // اسم المستخدم هو الهوية — لا يتغير من هنا
  $('uPass').value = '';
  $('uPass').parentElement.style.display = 'none'; // كلمة المرور لا تُعرض ولا تُعدّل من هنا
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

export const saveUser = async () => {
  const name = $('uName').value.trim().toLowerCase();
  const pass = $('uPass').value;
  const role = $('uRole').value, active = $('uActive').checked;
  if (!name || !/^[a-z0-9._-]+$/.test(name)) {
    $('uMsg').textContent = 'اكتب اسم مستخدم بحروف إنجليزية أو أرقام (من غير مسافات)';
    return;
  }
  if (!euId && pass.length < 6) {
    $('uMsg').textContent = 'كلمة المرور لازم 6 حروف أو أرقام على الأقل';
    return;
  }
  if (!euId && state.users.some(x => (x.username || x.name || '').toLowerCase() === name)) {
    $('uMsg').textContent = 'اسم المستخدم ده مسجل قبل كده';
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
  // حساب جديد: يتعمل في Firebase Auth بنفس كلمة المرور المكتوبة، وأول دخول بيغيّرها
  $('uMsg').textContent = 'جاري إنشاء الحساب...';
  try {
    const uid = await createStaffUser(name, pass, { name, username: name, role, active, perms });
    state.users.push(Object.assign({ id: uid }, { name, username: name, role, active, perms }));
    saveUsers();
    renderUsers();
    $('uo').style.display = 'none';
  } catch (e) {
    const c = (e && e.code) || '';
    $('uMsg').textContent = c.includes('email-already-in-use')
      ? 'اسم المستخدم ده متسجل قبل كده'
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

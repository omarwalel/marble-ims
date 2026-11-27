// شاشة إدارة المستخدمين: إضافة وتعديل وتعطيل وحذف الحسابات والصلاحيات
import { state, saveUsers } from '../core/store.js';
import { $, esc } from '../core/utils.js';
import { PERMS, ROLE_DEF } from '../config.js';
import { roleLabel, hashPassword } from '../services/auth.js';

const userRows = () =>
  state.users.map(u =>
    '<tr><td dir="ltr">' + esc(u.username) + '</td><td>' + roleLabel(u.role) + '</td><td>' +
    (u.active ? 'مفعل' : 'معطل') + '</td><td><button class="btn sec" onclick="editUser(\'' + u.id + '\')">تعديل</button> ' +
    '<button class="btn sec" onclick="toggleUserActive(\'' + u.id + '\')">' + (u.active ? 'تعطيل' : 'تفعيل') + '</button> ' +
    '<button class="btn sec" onclick="delUser(\'' + u.id + '\')">حذف</button></td></tr>'
  ).join('');

export const renderUsers = () => {
  $('utbl').innerHTML = '<tr><th>اسم المستخدم</th><th>الدور</th><th>الحالة</th><th></th></tr>' + userRows();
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
  $('uoTitle').textContent = 'مستخدم جديد';
  $('uUser').value = '';
  $('uUser').disabled = false;
  $('uPass').value = '';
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
  $('uUser').value = u.username;
  $('uUser').disabled = true;
  $('uPass').value = '';
  $('uRole').value = u.role;
  $('uActive').checked = u.active;
  buildPerms(u.perms || {});
  $('uMsg').textContent = '';
  $('uo').style.display = 'flex';
};

export const saveUser = async () => {
  const uname = $('uUser').value.trim(), pass = $('uPass').value, role = $('uRole').value, active = $('uActive').checked;
  if (!uname) {
    $('uMsg').textContent = 'اكتب اسم المستخدم';
    return;
  }
  if (!euId && state.users.some(x => x.username === uname)) {
    $('uMsg').textContent = 'اسم المستخدم ده مستخدم قبل كده';
    return;
  }
  if (!euId && !pass) {
    $('uMsg').textContent = 'اكتب كلمة مرور';
    return;
  }
  const perms = {};
  document.querySelectorAll('.perm:checked').forEach(c => (perms[c.value] = 1));
  if (euId) {
    const u = state.users.find(x => x.id === euId);
    u.role = role;
    u.active = active;
    u.perms = perms;
    if (pass) {
      u.password = await hashPassword(pass);
      u.mustChangePassword = false;
    }
    if (state.currentUser && state.currentUser.id === euId) state.currentUser = u;
  } else {
    state.users.push({
      id: 'u' + Date.now(),
      username: uname,
      password: await hashPassword(pass),
      role,
      active,
      perms,
    });
  }
  saveUsers();
  renderUsers();
  $('uo').style.display = 'none';
};

export const toggleUserActive = id => {
  if (id === state.currentUser.id) {
    alert('متقدرش تعطّل حسابك وانت داخل بيه');
    return;
  }
  const u = state.users.find(x => x.id === id);
  if (!u) return;
  u.active = !u.active;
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
  if (u.role === 'admin' && state.users.filter(x => x.role === 'admin' && x.active).length <= 1) {
    alert('لازم يفضل مدير واحد مفعّل على الأقل');
    return;
  }
  if (!confirm('حذف المستخدم ' + u.username + '؟')) return;
  state.users = state.users.filter(x => x.id !== id);
  saveUsers();
  renderUsers();
};

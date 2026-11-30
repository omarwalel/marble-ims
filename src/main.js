// نقطة دخول التطبيق: تجمع الطبقات كلها وتجهّز الواجهة
import { state } from './core/store.js';
import { $ } from './core/utils.js';
import { storage, KEYS } from './core/storage.js';
import { initSync } from './services/firebase.js';
import { exportX, importX, bkNote } from './services/excel.js';
import { tab } from './ui/tabs.js';
import { renderHome } from './ui/activity.js';
import { doLogin, logout, doChangePw, showLogin, hideLogin, afterLogin, afterLogout } from './ui/login.js';
import {
  dupNote, updateTop, calcVol, calcArea, setMode, toggleSale, toggleCust,
  buildLens, addBlock, initAddForm, noteManualCode, syncPrices, notePiecePrice,
} from './ui/add.js';
import { lookup, scanKey, scanImg, startCam, stopCam, clr, route } from './ui/scan.js';
import { render, edit, saveEdit, del, doDel, saveSale, setFilter } from './ui/records.js';
import { setStatusOf } from './ui/common.js';
import {
  renderUsers, newUser, editUser, saveUser, toggleUserActive, delUser, buildPerms, applyRolePreset,
} from './ui/users.js';
import { printLabels, printBlock, printAll, doPrint } from './ui/print.js';

// الدوال التي تستدعيها الأزرار المكتوبة داخل HTML (onclick) تُنشر على window
Object.assign(window, {
  tab, doLogin, logout, doChangePw, showLogin, hideLogin,
  dupNote, updateTop, calcVol, calcArea, setMode, toggleSale, toggleCust, buildLens, addBlock, noteManualCode, syncPrices, notePiecePrice,
  lookup, scanKey, scanImg, startCam, stopCam, clr,
  render, edit, saveEdit, del, doDel, saveSale, setStatusOf, setFilter,
  renderUsers, newUser, editUser, saveUser, toggleUserActive, delUser, buildPerms, applyRolePreset,
  printLabels, printBlock, printAll, doPrint,
  exportX, importX,
});

// بعض القوالب المولّدة تشير إلى data مباشرة (مثل printLabels([data[i]]))
Object.defineProperty(window, 'data', { get: () => state.data });

// الوضع الليلي/النهاري
const isDark = () =>
  document.documentElement.dataset.theme === 'dark' ||
  (!document.documentElement.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches);

const updateThemeBtn = () => {
  $('themeBtn').textContent = isDark() ? 'الوضع النهاري' : 'الوضع الليلي';
};

const toggleTheme = () => {
  const t = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  storage.setString(KEYS.theme, t);
  updateThemeBtn();
};

// تحديث الواجهة عند وصول تغيير من السحابة (جهاز تاني غيّر حاجة)
const refreshViews = () => {
  render();
  if (!$('p0').classList.contains('hide')) renderHome();
  // لو واقف على رابط مباشر (#CODE) وشاشة السجلات ظاهرة، حدّث العرض بالحالة الجديدة
  if (location.hash && !$('p2').classList.contains('hide')) route();
};

const updateSyncStatus = (ok, text) => {
  const el = $('dbst');
  if (!el) return;
  const d = new Date(), h = d.getHours();
  el.textContent = ok ? 'متصل · آخر مزامنة ' + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? ' ص' : ' م') : '⚠ ' + text;
  el.style.color = ok ? 'var(--ok)' : 'var(--mut)';
};

// نتيجة فحص الجلسة من Firebase: بائع مفعّل → دخول كامل، غير كده → صفحة عامة أو شاشة دخول
const onAuth = (profile, notice) => {
  if (profile) {
    hideLogin();
    afterLogin();
    route();
  } else {
    afterLogout(notice);
  }
};

const boot = async () => {
  const savedTheme = storage.getString(KEYS.theme);
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  updateThemeBtn();
  $('themeBtn').addEventListener('click', toggleTheme);

  initAddForm();
  render();
  bkNote();
  route();
  window.addEventListener('hashchange', route);

  // الاتصال بالسحابة: الزائر يشوف /public فقط، والبائع يدخل بحسابه فيشوف كل حاجة
  initSync(refreshViews, updateSyncStatus, onAuth).then(ok => {
    if (ok) route();
  });
};

boot();

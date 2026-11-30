// تبويب النشاط: سجل العمليات لحظي — مين غيّر إيه وإمتى
import { $, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { watchLog } from '../services/firebase.js';
import { state } from '../core/store.js';
import { blkOf, statusOf } from '../domain/blocks.js';

let rows = [];
let watching = false;

const ACTION = {
  status: ['تغيير حالة', 'y'],
  add: ['إضافة', 'g'],
  edit: ['تعديل', 'n'],
  delete: ['حذف', 'r'],
  sale: ['بيانات بيع', 'y'],
  import: ['استيراد', 'n'],
};

const fmtTs = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? 'النهاردة ' + time : d.toLocaleDateString('ar-EG') + ' ' + time;
};

export const renderLog = () => {
  if (!hasPerm('viewLog')) {
    $('loglist').innerHTML = '';
    $('logmsg').textContent = 'ماعندكش صلاحية عرض سجل العمليات';
    return;
  }
  $('logmsg').textContent = rows.length ? '' : 'لسه مفيش عمليات مسجلة';
  $('loglist').innerHTML = rows
    .map(r => {
      const det = r.code
        ? '<button class="btn sec sm" onclick="tab(2);lookup(\'' + esc(r.code) + '\')">' + esc(r.text) + '</button>'
        : esc(r.text);
      const a = ACTION[r.action] || [r.action, 'n'];
      return (
        '<div class="act-item"><div class="act-user" dir="ltr">' + esc((r.user || '?').trim().charAt(0).toUpperCase() || '?') + '</div>' +
        '<div class="act-body"><div class="act-top"><span class="bdg ' + a[1] + '">' + esc(a[0]) + '</span>' +
        (r.code ? '<span class="act-code" dir="ltr">' + esc(r.code) + '</span>' : '') +
        '<span class="act-time">' + esc(fmtTs(r.ts)) + '</span></div><div>' + det + '</div></div></div>'
      );
    })
    .join('');
};

export const initLogWatch = () => {
  if (watching) return;
  watching = true;
  watchLog(r => {
    rows = r;
    if (!$('p5').classList.contains('hide')) renderLog();
    if (!$('p0').classList.contains('hide')) renderHome();
  });
};

// الصفحة الرئيسية: أربع أرقام عن المخزون + آخر النشاط
const fmtN = n => (+n).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const renderHome = () => {
  const d = state.data;
  const avail = d.filter(x => statusOf(x) === 'available');
  const slabs = avail.filter(x => !x.raw);
  const blocks = new Set(d.map(x => blkOf(x))).size;
  const area = slabs.reduce((s, x) => s + (+x.area || 0), 0);
  const value = avail.reduce((s, x) => s + (+x.price || 0), 0);
  const card = (l, v) => '<div class="stat"><span>' + l + '</span><b>' + v + '</b></div>';
  $('stats').innerHTML =
    card('عدد البلوكات', fmtN(blocks)) +
    card('الطولات المتاحة', fmtN(slabs.length)) +
    card('مساحة المخزون', fmtN(area) + ' م²') +
    (hasPerm('viewPrice') ? card('قيمة المخزون', fmtN(value) + ' جنيه') : '');
  if (!hasPerm('viewLog')) {
    $('homeAct').innerHTML = '<div style="color:var(--mut)">ماعندكش صلاحية عرض سجل العمليات</div>';
    return;
  }
  const top = rows.slice(0, 8);
  $('homeAct').innerHTML = top.length
    ? '<table><tr><th>البلوك</th><th>العملية</th><th>المستخدم</th><th>الوقت</th></tr>' +
      top
        .map(r => {
          const a = ACTION[r.action] || [r.action, 'n'];
          const code = r.code
            ? '<a href="javascript:void(0)" dir="ltr" style="color:var(--ac);font-weight:700" onclick="tab(2);lookup(\'' + esc(r.code) + '\')">' + esc(r.code) + '</a>'
            : '—';
          return '<tr><td>' + code + '</td><td><span class="bdg ' + a[1] + '">' + esc(a[0]) + '</span></td><td>' + esc(r.user || '') + '</td><td>' + esc(fmtTs(r.ts)) + '</td></tr>';
        })
        .join('') +
      '</table>'
    : '<div style="color:var(--mut)">لسه مفيش عمليات مسجلة</div>';
};

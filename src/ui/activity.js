// تبويب النشاط: سجل العمليات لحظي — مين غيّر إيه وإمتى
import { $, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { watchLog } from '../services/firebase.js';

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
  });
};

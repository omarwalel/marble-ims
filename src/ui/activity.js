// تبويب النشاط: سجل العمليات لحظي — مين غيّر إيه وإمتى
import { $, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { watchLog } from '../services/firebase.js';

let rows = [];
let watching = false;

const ACTION = {
  status: 'تغيير حالة',
  add: 'إضافة',
  edit: 'تعديل',
  delete: 'حذف',
  sale: 'بيانات بيع',
  import: 'استيراد',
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
    $('logtbl').innerHTML = '';
    $('logmsg').textContent = 'ماعندكش صلاحية عرض سجل العمليات';
    return;
  }
  $('logmsg').textContent = rows.length ? '' : 'لسه مفيش عمليات مسجلة';
  $('logtbl').innerHTML =
    '<tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th><th>الكود</th></tr>' +
    rows
      .map(r => {
        const det = r.code
          ? '<button class="btn sec sm" onclick="tab(2);lookup(\'' + esc(r.code) + '\')">' + esc(r.text) + '</button>'
          : esc(r.text);
        return (
          '<tr><td style="white-space:nowrap">' + esc(fmtTs(r.ts)) + '</td><td dir="ltr">' + esc(r.user) + '</td><td>' +
          esc(ACTION[r.action] || r.action) + '</td><td>' + det + '</td><td dir="ltr">' + esc(r.code || '') + '</td></tr>'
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

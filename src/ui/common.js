// مكونات عرض مشتركة بين الشاشات: تغيير الحالة (متاح / محجوز / مباع)
import { state, saveBlocks } from '../core/store.js';
import { msg, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { logAction } from '../services/firebase.js';
import { blkOf, statusOf, setStatus } from '../domain/blocks.js';
import { STATUS, STATUS_KEYS } from '../config.js';
import { render, openSale } from './records.js';
import { lookup, showBlock } from './scan.js';

// قائمة منسدلة للحالة داخل الجداول
// m: 0 افتراضي (من شاشة السجلات)، 1 من نتيجة البحث، 2 من جدول التفاصيل
export const sel = (b, m) => {
  const st = statusOf(b);
  if (!hasPerm('editBlock'))
    return '<span class="bdg ' + (st === 'sold' ? 'r' : st === 'reserved' ? 'y' : 'g') + '">' + STATUS[st] + '</span>';
  const opts = STATUS_KEYS.map(
    k => '<option value="' + k + '"' + (st === k ? ' selected' : '') + '>' + STATUS[k] + '</option>'
  ).join('');
  return (
    '<select class="btn sec stsel st-' + st + '" data-c="' + esc(b.code) +
    '" onchange="setStatusOf(this.dataset.c,this.value,' + (m || 0) + ')">' + opts + '</select>'
  );
};

// أزرار لمس سريعة لتغيير الحالة بضغطة واحدة
export const statusBtns = (b, m) => {
  if (!hasPerm('editBlock'))
    return '<div class="stbtns">' + sel(b, m) + '</div>';
  const st = statusOf(b);
  return (
    '<div class="stbtns" role="group">' +
    STATUS_KEYS.map(
      k =>
        '<button type="button" class="stbtn st-' + k + (st === k ? ' on' : '') +
        '" onclick="setStatusOf(\'' + esc(b.code) + '\',\'' + k + '\',' + (m || 0) + ')">' + STATUS[k] + '</button>'
    ).join('') +
    '</div>'
  );
};

// لون رخام ثابت لكل بلوك حسب كوده (نفس اللون في الكروت والدرج ونتيجة البحث)
const STONES = [
  ['#d8d0c1', '#b3a995'], ['#dfd8ca', '#bdb29d'], ['#cfcac0', '#a09b90'],
  ['#e0d3bb', '#bfab87'], ['#c8cdcf', '#98a3a6'], ['#dcc9bb', '#b09681'],
];
export const stoneOf = k => {
  let h = 0;
  for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return STONES[h % STONES.length];
};

// كل الـ finishes المميزة في مجموعة طولات
export const finishesOf = g =>
  [...new Set(g.flatMap(x => String(x.finish || '').split(/\s*\+\s*/)).map(f => f.trim()).filter(Boolean))];

// مقاس الطولة: سمك×طول×عرض لو فيه سمك، وإلا طول×عرض
export const dims = x => (x.thick ? x.thick + '×' : '') + x.length + '×' + x.width;

export const setStatusOf = (c, st, m) => {
  try {
    const b = state.data.find(x => x.code === c);
    if (!b) throw new Error('الطولة مش موجودة');
    const prev = statusOf(b);
    if (prev === st) return;
    setStatus(b, st);
    saveBlocks();
    logAction('status', 'غيّر حالة ' + c + ' من ' + STATUS[prev] + ' إلى ' + STATUS[st], c);
    render();
    if (m === 1) lookup(c);
    else if (m !== 2) showBlock(state.data.filter(x => blkOf(x) === blkOf(b)));
    // مباع أو محجوز: بنطلب بيانات العميل على طول
    if ((st === 'sold' || st === 'reserved') && hasPerm('editBlock')) openSale(c, m);
  } catch (e) {
    msg('res', 'تعذّر تغيير الحالة: ' + esc(e.message), 'er');
  }
};

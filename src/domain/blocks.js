// منطق البلوكات والطولات: الأكواد، الأحجام، التجميع، الحالات (دوال نقية بدون DOM)
import { AR, STATUS } from '../config.js';

export const vol = (l, w, h) => +((l * w * h) / 1e6).toFixed(3);

export const ar = (l, w) => {
  l = +l;
  w = +w;
  return l && w ? +((l * w) / 1e4).toFixed(3) : '';
};

export const blkOf = b => b.blk || b.code.replace(/-\d+$/, '');

export const pcOf = b => b.piece || (/-(\d+)$/.exec(b.code) || [0, 1])[1];

// الحالة: متاح / محجوز / مباع — مع دعم السجلات القديمة (sold = true/false)
export const statusOf = b => b.status || (b.sold ? 'sold' : 'available');
export const statusLabel = b => STATUS[statusOf(b)] || 'متاح';

// يضبط الحالة ويحافظ على توافق sold مع النسخ القديمة
export const setStatus = (b, st) => {
  b.status = st;
  b.sold = st === 'sold';
};

export const prefOf = name => {
  let s = '';
  for (const ch of String(name || '')) {
    s += AR[ch] || (/[A-Za-z0-9]/.test(ch) ? ch.toUpperCase() : '');
    if (s.length >= 4) break;
  }
  return s || 'B';
};

export const nextCode = (data, name) => {
  const p = prefOf(name);
  let n = 0;
  const re = new RegExp('^' + p + '-(\\d+)$');
  data.forEach(b => {
    const m = re.exec(blkOf(b));
    if (m) n = Math.max(n, +m[1]);
  });
  return p + '-' + String(n + 1).padStart(4, '0');
};

export const totArea = g => +g.reduce((s, x) => s + (+(x.area ?? ar(x.length, x.width)) || 0), 0).toFixed(3);

const countSt = (g, st) => g.filter(x => statusOf(x) === st).length;

export const blkStatus = g => {
  if (g[0] && g[0].raw) return statusLabel(g[0]);
  const s = countSt(g, 'sold'), r = countSt(g, 'reserved');
  if (s === g.length) return 'كله مباع';
  if (!s && !r) return 'كله متاح';
  const parts = ['متاح ' + (g.length - s - r) + ' من ' + g.length];
  if (r) parts.push('محجوز ' + r);
  if (s) parts.push('مباع ' + s);
  return parts.join('، ');
};

const stBdg = b => {
  const st = statusOf(b);
  const cls = st === 'sold' ? 'r' : st === 'reserved' ? 'y' : 'g';
  return '<span class="bdg ' + cls + '">' + STATUS[st] + '</span>';
};

export const bdg = g => {
  if (g[0].raw) return stBdg(g[0]);
  if (g.length === 1) return stBdg(g[0]);
  const s = countSt(g, 'sold'), r = countSt(g, 'reserved');
  if (s === g.length) return '<span class="bdg r">مباع كله</span>';
  if (!s && !r) return '<span class="bdg g">متاح — ' + g.length + ' طولة</span>';
  const parts = ['<span class="bdg g">متاح ' + (g.length - s - r) + '</span>'];
  if (r) parts.push('<span class="bdg y">محجوز ' + r + '</span>');
  if (s) parts.push('<span class="bdg r">مباع ' + s + '</span>');
  return parts.join(' ');
};

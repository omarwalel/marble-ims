// منطق البلوكات والطولات: الأكواد، الأحجام، التجميع، الحالات (دوال نقية بدون DOM)
import { AR } from '../config.js';

export const vol = (l, w, h) => +((l * w * h) / 1e6).toFixed(3);

export const ar = (l, w) => {
  l = +l;
  w = +w;
  return l && w ? +((l * w) / 1e4).toFixed(3) : '';
};

export const blkOf = b => b.blk || b.code.replace(/-\d+$/, '');

export const pcOf = b => b.piece || (/-(\d+)$/.exec(b.code) || [0, 1])[1];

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

export const blkStatus = g => {
  if (g[0] && g[0].raw) return g[0].sold ? 'مباع' : 'متاح';
  const s = g.filter(x => x.sold).length;
  return s === g.length ? 'كله مباع' : s ? 'متاح ' + (g.length - s) + ' من ' + g.length + ' (مباع ' + s + ')' : 'كله متاح';
};

export const bdg = g => {
  if (g[0].raw) return g[0].sold ? '<span class="bdg r">مباع</span>' : '<span class="bdg g">متاح</span>';
  const s = g.filter(x => x.sold).length;
  if (s === g.length) return '<span class="bdg r">مباع كله</span>';
  if (!s) return '<span class="bdg g">متاح — ' + g.length + ' طولة</span>';
  return '<span class="bdg g">متاح ' + (g.length - s) + ' من ' + g.length + ' (مباع ' + s + ')</span>';
};

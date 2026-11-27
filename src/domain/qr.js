// بناء وقراءة محتوى الـ QR الخاص بالبلوكات والطولات
import { blkOf, pcOf, ar, totArea } from './blocks.js';

const cl = s => String(s ?? '').replace(/[;=|\n\r]/g, ' ').trim();

export const qrData = b => {
  const L = ['نوع البلوك: ' + cl(b.name) + (b.serial ? ' #' + b.serial : ''), 'رقم البلوك: ' + cl(blkOf(b))];
  if (b.country) L.push('بلد المنشأ: ' + cl(b.country));
  L.push(
    'رقم الطولة: ' + pcOf(b) + (b.pieces ? ' من ' + b.pieces : ''),
    'الكود: ' + cl(b.code),
    'الطول: ' + b.length + ' سم',
    'العرض: ' + b.width + ' سم',
    'المساحة: ' + (b.area ?? ar(b.length, b.width)) + ' م²'
  );
  if (b.finish) L.push('Finish: ' + cl(b.finish));
  L.push('التاريخ: ' + cl(b.date));
  if (b.notes) L.push('ملاحظات: ' + cl(b.notes).slice(0, 80));
  return L.join('\n');
};

export const qrBlock = g => {
  const b = g[0], r = !!b.raw;
  const L = ['نوع البلوك: ' + cl(b.name) + (b.serial ? ' #' + b.serial : ''), 'رقم البلوك: ' + cl(blkOf(b))];
  if (b.country) L.push('بلد المنشأ: ' + cl(b.country));
  if (b.bl && b.bw && b.bh) L.push('أبعاد البلوك: ' + b.bl + ' × ' + b.bw + ' × ' + b.bh + ' سم');
  if (b.vol) L.push('الحجم: ' + b.vol + ' م³');
  if (r) L.push('الحالة: خام');
  else L.push('عدد الطولات: ' + g.length, 'إجمالي المساحة: ' + totArea(g) + ' م²');
  L.push('التاريخ: ' + cl(b.date));
  if (b.bnotes) L.push('ملاحظات: ' + cl(b.bnotes).slice(0, 80));
  if (!r && g.length <= 25)
    g.slice()
      .sort((x, y) => pcOf(x) - pcOf(y))
      .forEach(x => L.push('طولة ' + pcOf(x) + ': ' + x.length + ' × ' + x.width + ' = ' + (x.area ?? ar(x.length, x.width)) + ' م²'));
  return L.join('\n');
};

export const parseMB = v => {
  const o = {};
  v.split(';')
    .slice(1)
    .forEach(p => {
      const i = p.indexOf('=');
      if (i > 0) o[p.slice(0, i)] = p.slice(i + 1);
    });
  return o;
};

export const parseTxt = v => {
  const o = {}, ps = [];
  const num = s => (/[\d.]+/.exec(s) || [''])[0];
  v.split(/\r?\n/).forEach(l => {
    const i = l.indexOf(':');
    if (i < 1) return;
    const k = l.slice(0, i).trim(), x = l.slice(i + 1).trim();
    let m;
    if ((m = /^طولة\s*(\S+)$/.exec(k))) {
      const q = /^([\d.]+)\s*[×x]\s*([\d.]+)\s*=\s*([\d.]+)/.exec(x);
      if (q) ps.push(m[1] + ':' + q[1] + 'x' + q[2] + '=' + q[3]);
      return;
    }
    if (k === 'نوع البلوك') o.name = x;
    else if (k === 'بلد المنشأ') o.c = x;
    else if (k === 'الفنيش' || k === 'Finish') o.f = x;
    else if (k === 'أبعاد البلوك') o.bd = x;
    else if (k === 'الحجم') o.v = num(x);
    else if (k === 'الحالة') o.st = x;
    else if (k === 'رقم البلوك') o.blk = x;
    else if (k === 'رقم الطولة') {
      o.pc = num(x);
      const t = /من\s*(\d+)/.exec(x);
      if (t) o.of = t[1];
    } else if (k === 'الكود') o.code = x;
    else if (k === 'الطول') o.l = num(x);
    else if (k === 'العرض') o.w = num(x);
    else if (k === 'المساحة' || k === 'إجمالي المساحة') o.a = num(x);
    else if (k === 'التاريخ') o.d = x;
    else if (k === 'ملاحظات' || k === 'عدد الطولات') o.n = x;
  });
  if (ps.length) o.p = ps.join('|');
  return o;
};

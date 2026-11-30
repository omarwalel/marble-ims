// بناء وقراءة محتوى الـ QR الخاص بالبلوكات والطولات
// الـ QR بيحمل البيانات نفسها كنص عربي (مش رابط): أي كاميرا موبايل تعرضه كنص،
// وفيه حالة البيع وقت الطباعة (متاح / محجوز / مباع). الحالة الحالية بعد أي تغيير
// بتظهر لحظيًا على صفحة العميل (#الكود) لأن النص المطبوع مش بيتحدث لوحده.
// السعر (سعر البيع) بيظهر لو موجود. سعر التكلفة مش بيتكتب في الـ QR أبدًا.
import { statusLabel, blkStatus } from './blocks.js';

const num = x => (x === undefined || x === null || x === '' ? '' : String(+(+x).toFixed(3)));
const blkKey = b => b.blk || String(b.code).replace(/-\d+$/, '');

const head = (b, dims = true, withBlk = true) => {
  const L = [];
  L.push('نوع البلوك: ' + b.name + (b.serial ? ' #' + b.serial : ''));
  if (b.country) L.push('بلد المنشأ: ' + b.country);
  if (withBlk) L.push('رقم البلوك: ' + blkKey(b));
  if (dims && b.bl && b.bw && b.bh) {
    L.push('أبعاد البلوك: ' + num(b.bl / 100) + ' × ' + num(b.bw / 100) + ' × ' + num(b.bh / 100) + ' م');
    L.push('الحجم: ' + num(b.vol || (b.bl * b.bw * b.bh) / 1e6) + ' م³');
  }
  return L;
};
const priceLine = b => (+b.price > 0 ? ['السعر: ' + num(b.price) + ' جنيه'] : []);

// QR الطولة
export const qrData = b => {
  const L = ['الكود: ' + b.code].concat(head(b, false, false));
  if (!b.raw) {
    L.push('رقم الطولة: ' + (b.piece || (/-(\d+)$/.exec(b.code) || [0, 1])[1]) + (b.pieces ? ' من ' + b.pieces : ''));
    if (b.finish) L.push('Finish: ' + b.finish);
    if (b.length && b.width) {
      L.push('الطول: ' + num(b.length) + ' سم');
      L.push('العرض: ' + num(b.width) + ' سم');
      if (+b.thick > 0) L.push('السمك: ' + num(b.thick) + ' سم');
      L.push('المساحة: ' + num(b.area || (b.length * b.width) / 1e4) + ' م²');
    }
  }
  L.push('الحالة: ' + statusLabel(b));
  if (b.date) L.push('التاريخ: ' + b.date);
  return L.concat(priceLine(b)).join('\n');
};

// QR البلوك كله (مع قائمة الطولات)
export const qrBlock = g => {
  const b = g[0];
  const L = ['كود البلوك: ' + blkKey(b)].concat(head(b));
  if (b.raw) {
    L.push('الحالة: خام');
    L.push('حالة البيع: ' + statusLabel(b));
  } else {
    const area = g.reduce((s, x) => s + (+(x.area || (x.length * x.width) / 1e4) || 0), 0);
    L.push('عدد الطولات: ' + g.length);
    const fins = [...new Set(g.map(x => (x.finish || '').trim()).filter(Boolean))];
    if (fins.length) L.push('Finish: ' + fins.join(' ، '));
    L.push('إجمالي المساحة: ' + num(area) + ' م²');
    g.forEach(x => {
      const pc = x.piece || (/-(\d+)$/.exec(x.code) || [0, 1])[1];
      L.push('طولة ' + pc + ' (' + x.code + '): ' + num(x.length) + ' × ' + num(x.width) + ' = ' + num(x.area || (x.length * x.width) / 1e4) + (x.finish ? ' | Finish: ' + x.finish : ''));
    });
    L.push('حالة البيع: ' + blkStatus(g));
  }
  if (b.date) L.push('التاريخ: ' + b.date);
  let t = L.concat(priceLine(b)).join('\n');
  if (t.length > 900) {
    // بلوك فيه طولات كتير: نكتفي بالملخص عشان الـ QR يفضل مقروء
    const keep = L.filter(l => !/^طولة /.test(l));
    t = keep.concat(priceLine(b)).join('\n');
  }
  return t;
};

// قراءة الملصقات القديمة بصيغة MB;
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

// قراءة الملصقات القديمة بصيغة النص العربي متعدد الأسطر
export const parseTxt = v => {
  const o = {}, ps = [];
  const num = s => (/[\d.]+/.exec(s) || [''])[0];
  v.split(/\r?\n/).forEach(l => {
    const i = l.indexOf(':');
    if (i < 1) return;
    const k = l.slice(0, i).trim(), x = l.slice(i + 1).trim();
    let m;
    if ((m = /^طولة\s*(\S+)(?:\s*\([^)]*\))?$/.exec(k))) {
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
    else if (k === 'السعر') o.pr = num(x);
    else if (k === 'ملاحظات' || k === 'عدد الطولات') o.n = x;
  });
  if (ps.length) o.p = ps.join('|');
  return o;
};

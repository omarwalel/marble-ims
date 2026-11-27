// بناء وقراءة محتوى الـ QR الخاص بالبلوكات والطولات
// الملصقات الجديدة تحمل رابطًا مباشرًا يفتح صفحة الطولة/البلوك بحالتها الحالية،
// فيفضل الـ QR المطبوع صالحًا مهما اتغيّرت البيانات. الملصقات القديمة (نصوص) لسه مدعومة في الماسح.
const APP_URL = 'https://youssef336.github.io/marble-ims/';

export const qrUrl = code => APP_URL + '#' + encodeURIComponent(code);

export const qrData = b => qrUrl(b.code);

export const qrBlock = g => qrUrl(g[0].blk || g[0].code);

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

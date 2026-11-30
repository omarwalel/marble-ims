// شاشة السجلات/المسح: البحث بالكود أو الباركود وعرض تفاصيل البلوك
import { state } from '../core/store.js';
import { $, msg, esc, m2 } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { blkOf, pcOf, ar, vol, bdg, totArea, statusOf } from '../domain/blocks.js';
import { parseMB, parseTxt } from '../domain/qr.js';
import { sel, statusBtns, stoneOf, finishesOf, dims } from './common.js';
import { tab } from './tabs.js';

// الأسعار: تظهر بس للي عنده صلاحية عرض الأسعار (مدير/مسؤول أسعار)
const money = n => (n === undefined || n === null || n === '' ? '-' : (+n).toLocaleString('en-US'));
const priceInfo = b =>
  hasPerm('viewPrice')
    ? info('السعر', b.price === undefined || b.price === null || b.price === '' ? '' : money(b.price) + ' جنيه') +
      info('سعر التكلفة', b.cost === undefined || b.cost === null || b.cost === '' ? '' : money(b.cost) + ' جنيه')
    : '';
// خلية معلومة داخل شبكة التفاصيل (الفاضي بيختفي)
const info = (k, v) => (v === '' || v === undefined || v === null ? '' : '<div><span>' + k + '</span><b>' + v + '</b></div>');

export const showBlock = g0 => {
  const b = g0[0];
  const g = g0.slice().sort((x, y) => pcOf(x) - pcOf(y));
  const c = stoneOf(blkOf(b));
  const cs = [...new Set(g.map(x => x.cust).filter(Boolean))];
  const saleInfo = b.raw
    ? info('رقم الإيصال', esc(b.rcpt || '')) + info('اسم العميل', esc(b.cust || '')) + info('تواصل العميل', esc(b.contact || ''))
    : info('العملاء', cs.map(esc).join(' ، '));
  const chips =
    (b.raw ? '<span class="chip">خام</span>' : '<span class="chip">' + g.length + ' طولة</span>') +
    (b.country ? '<span class="chip">' + esc(b.country) + '</span>' : '') +
    (!b.raw && totArea(g) ? '<span class="chip">' + totArea(g) + ' م²</span>' : '') +
    finishesOf(g).map(f => '<span class="chip fin">' + esc(f) + '</span>').join('');
  let h =
    '<div class="bcard" style="cursor:default"><div class="bc-h" style="background:linear-gradient(135deg,' +
    c[0] + ',' + c[1] + ')"><span class="bc-code" dir="ltr">' + esc(blkOf(b)) + '</span><b>' + esc(b.name) +
    (b.serial ? ' #' + b.serial : '') + '</b></div><div class="bc-b"><div>' + bdg(g) + '</div><div class="chips">' + chips + '</div>' +
    '<div class="dr-info">' +
    info('أبعاد البلوك (متر)', b.bl ? '<span dir="ltr">' + m2(b.bl) + ' × ' + m2(b.bw) + ' × ' + m2(b.bh) + '</span>' : '') +
    info('الحجم م³', b.bl ? b.vol || vol(b.bl, b.bw, b.bh) : '') +
    info('التصنيع', b.raw ? 'خام' : 'مصنع') +
    info('عدد الطولات', b.raw ? '' : g.length) +
    info('إجمالي المساحة م²', b.raw ? '' : totArea(g)) +
    info('التاريخ', esc(b.date || '')) +
    priceInfo(b) + saleInfo +
    info('ملاحظات البلوك', esc(b.bnotes || '')) + '</div>';
  if (!b.raw)
    h +=
      '<div class="dr-sub">حالة كل طولة</div><div class="slabs">' +
      g.map(x => {
        const st = statusOf(x);
        return (
          '<div class="slab st-' + st + '"><div class="sl-t"><b>طولة ' + pcOf(x) + '</b><span dir="ltr">' + esc(x.code) + '</span></div>' +
          '<div class="sl-m">' + dims(x) + ' سم' + (x.finish ? ' · ' + esc(x.finish) : '') +
          (hasPerm('viewPrice') && x.price ? ' · ' + money(x.price) + ' جنيه' : '') + '</div>' + sel(x) + '</div>'
        );
      }).join('') + '</div>';
  else h += '<div class="dr-sub">الحالة</div>' + statusBtns(b, 1);
  h +=
    '<div class="row" style="margin-top:6px"><button class="btn sec" onclick="exportX(\'' + esc(blkOf(b)) + '\')">تحميل Excel للبلوك</button>' +
    '<button class="btn sec" onclick="printBlock(\'' + esc(blkOf(b)) + '\')">طباعة الباركود</button></div></div></div>';
  $('res').innerHTML = h;
  $('scan').focus();
};

// عرض طولة واحدة (من نتيجة بحث بالكود الكامل)
const showSlab = b => {
  const c = stoneOf(blkOf(b));
  $('res').innerHTML =
    '<div class="bcard" style="cursor:default"><div class="bc-h" style="background:linear-gradient(135deg,' +
    c[0] + ',' + c[1] + ')"><span class="bc-code" dir="ltr">' + esc(b.code) + '</span><b>' + esc(b.name) +
    (b.serial ? ' #' + b.serial : '') + '</b></div><div class="bc-b"><div class="chips">' +
    '<span class="chip">طولة ' + pcOf(b) + (b.pieces ? ' من ' + b.pieces : '') + '</span>' +
    (b.country ? '<span class="chip">' + esc(b.country) + '</span>' : '') +
    (b.finish ? '<span class="chip fin">' + esc(b.finish) + '</span>' : '') + '</div>' +
    '<div class="dr-info">' +
    info('رقم البلوك', esc(blkOf(b))) +
    info('المقاس (سم)', '<span dir="ltr">' + dims(b) + '</span>') +
    info('المساحة م²', b.area ?? ar(b.length, b.width)) +
    info('التاريخ', esc(b.date || '')) +
    priceInfo(b) +
    info('رقم الإيصال', esc(b.rcpt || '')) +
    info('اسم العميل', esc(b.cust || '')) +
    info('تواصل العميل', esc(b.contact || '')) +
    info('ملاحظات', esc(b.notes || '')) + '</div>' +
    '<div class="dr-sub">الحالة</div>' + statusBtns(b, 1) + '</div></div>';
  $('scan').focus();
};

// صفحة العميل العامة: أي حد يمسح الـ QR يشوف بيانات المنتج والحالة الحالية — من غير أسعار
// ولا بيانات بيع. البيانات بتيجي من /public (نسخة مصفّاة على السيرفر) ومتحدثة لحظيًا.
// في آخر الصفحة زرار دخول للبائعين: بعد الدخول يشوف الأسعار والتفاصيل الكاملة.
export const showPublic = h0 => {
  const code = h0;
  const pub = state.publicData || [];
  const b = pub.find(x => x.code === code) || pub.find(x => blkOf(x) === code);
  const loginRow =
    '<div class="row" style="margin-top:14px;border-top:1px solid var(--bd);padding-top:14px">' +
    '<button class="btn" onclick="showLogin()">تسجيل دخول البائعين</button></div>' +
    '<div style="color:var(--mut);font-size:12px;margin-top:6px">للبائعين والإدارة فقط — بعد الدخول تظهر الأسعار والتفاصيل الكاملة</div>';
  if (!b) {
    $('res').innerHTML =
      '<div class="msg er">الكود ' + esc(code) + ' مش موجود في السجل</div>' + loginRow;
    return;
  }
  const g = pub.filter(x => blkOf(x) === blkOf(b));
  const isBlockView = b.raw || blkOf(b) === b.code;
  const c = stoneOf(blkOf(b));
  const chips =
    (isBlockView ? '' : '<span class="chip">طولة ' + pcOf(b) + (b.pieces ? ' من ' + b.pieces : '') + '</span>') +
    (b.country ? '<span class="chip">' + esc(b.country) + '</span>' : '') +
    (b.finish ? '<span class="chip fin">' + esc(b.finish) + '</span>' : '') +
    '<span class="chip">' + (b.raw ? 'خام' : 'مصنع') + '</span>';
  let h =
    '<div class="bcard" style="cursor:default"><div class="bc-h" style="background:linear-gradient(135deg,' +
    c[0] + ',' + c[1] + ')"><span class="bc-code" dir="ltr">' + esc(isBlockView ? blkOf(b) : b.code) + '</span><b>' + esc(b.name) +
    (b.serial ? ' #' + b.serial : '') + '</b></div><div class="bc-b"><div>' + bdg(isBlockView && !b.raw ? g : [b]) + '</div>' +
    '<div class="chips">' + chips + '</div><div class="dr-info">' +
    (isBlockView ? '' : info('رقم البلوك', esc(blkOf(b)))) +
    info('أبعاد البلوك (متر)', b.bl ? '<span dir="ltr">' + m2(b.bl) + ' × ' + m2(b.bw) + ' × ' + m2(b.bh) + '</span>' : '') +
    info('الحجم م³', b.bl ? b.vol || vol(b.bl, b.bw, b.bh) : '') +
    info('المقاس (سم)', b.length ? '<span dir="ltr">' + b.length + ' × ' + b.width + '</span>' : '') +
    info('عدد الطولات', !b.raw && isBlockView ? g.length : '') +
    info('إجمالي المساحة م²', !b.raw && isBlockView ? totArea(g) : '') +
    info('المساحة م²', b.area || (b.length && b.width) ? b.area ?? ar(b.length, b.width) : '') +
    info('التاريخ', esc(b.date || '')) + '</div>';
  if (!b.raw && isBlockView && g.length > 1) {
    h +=
      '<div class="dr-sub">الطولات</div><div class="slabs">' +
      g.map(x =>
        '<div class="slab st-' + statusOf(x) + '"><div class="sl-t"><b>طولة ' + pcOf(x) + '</b></div>' +
        '<div class="sl-m">' + dims(x) + ' سم' + (x.finish ? ' · ' + esc(x.finish) : '') +
        ((x.area ?? ar(x.length, x.width)) ? ' · ' + (x.area ?? ar(x.length, x.width)) + ' م²' : '') + '</div>' + bdg([x]) + '</div>'
      ).join('') + '</div>';
  }
  h += '<div class="msg ok">الحالة بتتحدث لحظيًا — أي تغيير في المصنع يظهر هنا فورًا</div>' + loginRow + '</div></div>';
  $('res').innerHTML = h;
};

// قراءة محتوى ملصق قديم (نص) وعرضه — الملصقات الجديدة روابط وتدخل من route/lookup مباشرة
const showQR = v => {
  const o = v.indexOf('MB;') === 0 ? parseMB(v) : parseTxt(v);
  $('scan').value = '';
  if (o.code && state.data.some(b => b.code === o.code)) {
    lookup(o.code);
    return;
  }
  if (!o.code && o.blk && state.data.some(b => blkOf(b) === o.blk)) {
    lookup(o.blk);
    return;
  }
  const row = (k, x) => '<div>' + k + ': <b>' + esc(x) + '</b></div>';
  const xr = () =>
    (o.c ? row('بلد المنشأ', o.c) : '') + (o.bd ? row('أبعاد البلوك', o.bd) : '') +
    (o.v ? row('الحجم م³', o.v) : '') + (o.st ? row('الحالة', o.st) : '') + (o.f ? row('Finish', o.f) : '') + (o.pr ? row('السعر', o.pr) : '');
  let h = '<div class="msg ok">البيانات دي مقروءة من الباركود — الحالة الحالية تظهر بالبحث بالكود</div><div class="info" style="margin-top:10px">';
  if (o.p) {
    h +=
      row('نوع البلوك', o.name) + row('رقم البلوك', o.blk) + xr() + row('عدد الطولات', o.n) +
      row('إجمالي المساحة م²', o.a) + row('التاريخ', o.d) +
      '</div><div class="scroll"><table style="margin-top:10px"><tr><th>رقم الطولة</th><th>الطول</th><th>العرض</th><th>المساحة م²</th></tr>' +
      o.p.split('|').map(s => {
        const m = /^(.*?):(.*)x(.*)=(.*)$/.exec(s) || [];
        return '<tr><td>' + esc(m[1]) + '</td><td>' + esc(m[2]) + '</td><td>' + esc(m[3]) + '</td><td>' + esc(m[4]) + '</td></tr>';
      }).join('') + '</table></div>';
  } else if (o.code) {
    h +=
      row('نوع البلوك', o.name) + row('رقم البلوك', o.blk) + xr() +
      row('رقم الطولة', o.pc + (o.of ? ' من ' + o.of : '')) + row('الكود', o.code) + row('الطول (سم)', o.l) +
      row('العرض (سم)', o.w) + row('المساحة م²', o.a) + row('التاريخ', o.d) + (o.n ? row('ملاحظات', o.n) : '') + '</div>';
  } else if (o.blk && o.st) {
    h += row('نوع البلوك', o.name) + row('رقم البلوك', o.blk) + xr() + row('التاريخ', o.d) + '</div>';
  } else if (o.blk) {
    lookup(o.blk);
    return;
  } else h += '<div>باركود غير مفهوم</div></div>';
  $('res').innerHTML = h;
  $('scan').focus();
};

export const lookup = v => {
  v = (v || '').trim();
  if (!v) return;
  if (/^data:text\/html;base64,/i.test(v)) {
    try {
      const bin = atob(v.split(',')[1]), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      showQR(new TextDecoder().decode(u).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''));
      return;
    } catch (e) {}
  }
  if (/^https?:\/\//i.test(v)) {
    const hh = v.split('#')[1];
    if (hh) {
      try {
        v = decodeURIComponent(hh);
      } catch (e) {
        v = hh;
      }
    }
  }
  if (v.indexOf('MB;') === 0 || (v.indexOf('\n') > 0 && /(^|\n)\s*(الكود|رقم البلوك)\s*:/.test(v))) {
    showQR(v);
    return;
  }
  const g0 = state.data.filter(x => blkOf(x).toLowerCase() === v.toLowerCase());
  if (g0.length) {
    $('scan').value = '';
    showBlock(g0);
    return;
  }
  const b = state.data.find(x => x.code.toLowerCase() === v.toLowerCase());
  $('scan').value = '';
  if (!b) {
    const g = state.data.filter(x => blkOf(x).toLowerCase() === v.toLowerCase());
    if (g.length) {
      showBlock(g);
      return;
    }
    const ms = state.data.filter(x => x.name.toLowerCase().includes(v.toLowerCase()));
    if (ms.length) {
      $('res').innerHTML =
        '<div class="info" style="margin-top:10px"><div>لقيت ' + ms.length + ' نتيجة بالاسم — اختار:</div>' +
        ms.slice(0, 50).map(x =>
          '<div><button class="btn sec" onclick="lookup(\'' + esc(x.code) + '\')">' + esc(x.code) + '</button> ' +
          esc(x.name) + (x.serial ? ' #' + x.serial : '') + ' — ' + x.length + ' سم</div>'
        ).join('') + '</div>';
      return;
    }
    $('res').innerHTML = '<div class="msg er">مفيش بلوك بالكود: ' + esc(v) + '</div>';
    return;
  }
  showSlab(b);
};

let sb = '', st = null;
export const scanKey = e => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const i = $('scan');
  sb += i.value + '\n';
  i.value = '';
  clearTimeout(st);
  st = setTimeout(() => {
    const v = sb.trim();
    sb = '';
    lookup(v);
  }, 250);
};

export const scanImg = async inp => {
  const f = inp.files[0];
  inp.value = '';
  if (!f) return;
  if (!hasPerm('scan')) {
    msg('res', 'ماعندكش صلاحية استخدام الماسح', 'er');
    return;
  }
  if (typeof Html5Qrcode === 'undefined') {
    msg('res', 'مكتبة الكاميرا ماتحملتش — حدّث الصفحة', 'er');
    return;
  }
  msg('res', 'جاري قراءة الصورة...');
  try {
    const h = new Html5Qrcode('rdr2', {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
      verbose: false,
    });
    const t = await h.scanFile(f, false);
    lookup(t);
  } catch (e) {
    msg('res', 'مقدرتش أقرا الباركود من الصورة. صوّر من قريب وخلي الباركود واضح وكامل في الصورة.', 'er');
  }
};

let h5 = null;
export const startCam = async () => {
  if (!hasPerm('scan')) {
    msg('res', 'ماعندكش صلاحية استخدام الماسح', 'er');
    return;
  }
  if (typeof Html5Qrcode === 'undefined') {
    msg('res', 'مكتبة الكاميرا ماتحملتش — حدّث الصفحة', 'er');
    return;
  }
  try {
    $('rdr').classList.remove('hide');
    $('camStop').classList.remove('hide');
    h5 = new Html5Qrcode('rdr', {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
      verbose: false,
    });
    await h5.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 240 } },
      t => {
        stopCam();
        lookup(t);
      },
      () => {}
    );
  } catch (e) {
    stopCam();
    msg('res', 'مقدرتش أفتح الكاميرا مباشرة (' + esc((e && e.message) || e) + '). استخدم زرار "تصوير QR" بدلها، أو افتح الرابط في المتصفح مباشرة.', 'er');
  }
};

export const stopCam = () => {
  const h = h5;
  h5 = null;
  if (h) {
    h.stop().then(() => h.clear()).catch(() => {});
  }
  $('rdr').classList.add('hide');
  $('camStop').classList.add('hide');
};

export const clr = () => {
  stopCam();
  $('res').innerHTML = '';
  $('scan').value = '';
  $('scan').focus();
};

// فتح رابط مباشر لبلوك أو طولة (#CODE)
export const route = () => {
  let h = '';
  try {
    h = decodeURIComponent((location.hash || '').slice(1));
  } catch (e) {}
  if (!h) return;
  tab(2);
  if (state.currentUser) lookup(h);
  else {
    // زائر على رابط عميل: اقفل طبقة الدخول لو كانت مفتوحة ووريه زرار الرجوع
    $('loginOv').style.display = 'none';
    const lb = $('luBack');
    if (lb) lb.style.display = '';
    showPublic(h);
  }
};

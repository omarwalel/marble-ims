// شاشة إدارة البيانات: السجل الكامل، البحث والفلاتر، التعديل، الحذف، بيانات البيع
import { state, saveBlocks } from '../core/store.js';
import { $, msg, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { logAction } from '../services/firebase.js';
import { blkOf, pcOf, ar, vol, totArea, bdg, statusOf } from '../domain/blocks.js';
import { STATUS } from '../config.js';
import { sel, statusBtns, stoneOf, finishesOf, dims } from './common.js';
import { lookup, showBlock } from './scan.js';
import { watchLog } from '../services/firebase.js';

const FLT = { st: '', mode: '' };

const f1 = n => (+n).toLocaleString('en-US', { maximumFractionDigits: 1 });
const money = n => (n === undefined || n === null || n === '' ? '-' : (+n).toLocaleString('en-US'));


// ===== بطاقات البلوكات + لوحة التفاصيل الجانبية =====
// (stoneOf / finishesOf / dims في common.js عشان تتشاركها شاشة السجلات)
const grpOf = k => state.data.filter(x => blkOf(x) === k);
const stCls = st => (st === 'sold' ? 'r' : st === 'reserved' ? 'y' : 'g');

// شارة واحدة للبلوك: مباع لو كله مباع، متاح لو فيه طولة متاحة، وإلا محجوز
const oneBdg = g => {
  if (g[0].raw) return bdg(g);
  const st = g.every(x => statusOf(x) === 'sold') ? 'sold' : g.some(x => statusOf(x) === 'available') ? 'available' : 'reserved';
  return '<span class="bdg ' + stCls(st) + '">' + STATUS[st] + '</span>';
};

const cardsHtml = gs =>
  gs.map(g => {
    const b = g[0], k = esc(blkOf(b));
    const blockDims = b.bl && b.bw && b.bh ? b.bl + '×' + b.bw + '×' + b.bh + ' سم' : (b.raw ? '' : dims(b) + ' سم');
    const sub = [b.country, blockDims].filter(Boolean).map(esc).join(' · ');
    const dot = st => '<i class="dot ' + st + '"></i>';
    const chips = b.raw
      ? '<span class="sc">خام</span>' + (b.vol ? '<span class="sc">' + b.vol + ' م³</span>' : '')
      : g.map(x => '<span class="sc">' + dot(statusOf(x)) + 'طولة ' + pcOf(x) + ' · ' + esc(x.length + '×' + x.width) + '</span>').join('');
    const av = g.filter(x => statusOf(x) === 'available');
    const val = av.reduce((t, x) => t + (+(x.price || b.price) || 0), 0);
    const st = (n, l) => '<span>' + l + ': <b>' + n + '</b></span>';
    const foot = b.raw
      ? st(STATUS[statusOf(b)], 'الحالة')
      : st(av.length + ' ' + (av.length === 1 ? 'طولة' : 'طولات'), 'المتاح') + st(f1(totArea(av)) + ' م²', 'المساحة') + (hasPerm('viewPrice') && val ? st(money(val) + ' جنيه', 'القيمة') : '');
    return (
      '<div class="bcard" onclick="openDrawer(\'' + k + '\')"><div class="bk-top"><div class="bk-id"><span class="bk-code" dir="ltr">' + k +
      '</span><div><b class="bk-name">' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</b><div class="bk-sub">' + sub +
      '</div></div></div><div class="bk-pr">' + (hasPerm('viewPrice') && b.price ? '<b>' + money(b.price) + ' جنيه</b>' : '') + oneBdg(g) +
      '</div></div><div class="bk-chips">' + chips + '</div><div class="bk-foot"><div class="bk-st">' + foot + '</div><button class="btn sec sm" type="button">فتح التفاصيل</button></div></div>'
    );
  }).join('') || '<div class="empty">📭<br>مفيش بلوكات هنا</div>';

let drKey = '';
let logRows = [];
let logWatching = false;

const drLogHtml = k => {
  if (!hasPerm('viewLog')) return '';
  const rs = logRows.filter(r => r.code && (r.code === k || r.code.startsWith(k + '-'))).slice(0, 8);
  const fmt = ts => (ts ? new Date(ts).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '');
  return (
    '<div class="dr-sub">سجل نشاط البلوك</div>' +
    (rs.length
      ? rs.map(r => '<div class="dr-log"><b dir="ltr">' + esc(r.user || '') + '</b> ' + esc(r.text || '') + '<span>' + esc(fmt(r.ts)) + '</span></div>').join('')
      : '<div class="dr-log" style="color:var(--mut)">مفيش عمليات مسجلة</div>')
  );
};

const drawerHtml = k => {
  const g = grpOf(k);
  if (!g.length) return '';
  const b = g[0], ek = esc(k), i0 = state.data.indexOf(b);
  const info = (l, v) => (v ? '<div><span>' + l + '</span><b>' + v + '</b></div>' : '');
  const cs = [...new Set(g.map(x => x.cust).filter(Boolean))].map(esc).join(' ، ');
  let h =
    '<div class="dr-top"><div><div class="bc-code" dir="ltr">' + ek + '</div><h3>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') +
    '</h3></div><button class="btn sec sm" onclick="closeDrawer()">✕</button></div><div style="margin:6px 0 10px">' + bdg(g) + '</div>' +
    '<div class="dr-info">' +
    info('بلد المنشأ', esc(b.country || '')) + info('التصنيع', b.raw ? 'خام' : 'مصنع') + info('الحجم م³', b.vol || '') +
    info('عدد الطولات', b.raw ? '' : g.length) + info('المساحة م²', b.raw ? '' : totArea(g) || '') + info('التاريخ', esc(b.date || '')) +
    (hasPerm('viewPrice') ? info('السعر', b.price ? money(b.price) + ' جنيه' : '') + info('التكلفة', b.cost ? money(b.cost) + ' جنيه' : '') : '') +
    info('العميل', cs) + info('ملاحظات', esc(b.bnotes || '')) + '</div>';
  if (b.raw) {
    h += '<div class="dr-sub">الحالة</div>' + statusBtns(b, 2);
  } else {
    h += '<div class="dr-sub">حالة كل طولة</div><div class="slabs">' +
      g.map(x => {
        const st = statusOf(x);
        return (
          '<div class="slab st-' + st + '"><div class="sl-t"><b>طولة ' + pcOf(x) + '</b><span dir="ltr">' + esc(x.code) + '</span></div>' +
          '<div class="sl-m">' + dims(x) + ' سم' + (x.finish ? ' · ' + esc(x.finish) : '') +
          (hasPerm('viewPrice') && x.price ? ' · ' + money(x.price) + ' جنيه' : '') + '</div>' + sel(x, 2) + '</div>'
        );
      }).join('') + '</div>';
  }
  h += '<div class="dr-sub">إجراءات</div><div class="row" style="margin-top:6px">' +
    '<button class="btn sm" onclick="printBlock(\'' + ek + '\')">طباعة QR البلوك</button>' +
    (b.raw ? '' : '<button class="btn sec sm" onclick="printLabels(grpOf_(\'' + ek + '\'))">ملصقات الطولات</button>') +
    '<button class="btn sec sm" onclick="closeDrawer();tab(2);lookup(\'' + ek + '\')">صفحة البلوك</button>' +
    (hasPerm('exportData') ? '<button class="btn sec sm" onclick="exportX(\'' + ek + '\')">Excel</button>' : '') +
    (hasPerm('editBlock') ? '<button class="btn sec sm" onclick="edit(' + i0 + ')">تعديل</button>' : '') +
    (hasPerm('delBlock') ? '<button class="btn sec sm" onclick="del(' + i0 + ')">حذف</button>' : '') + '</div>';
  return h + '<div id="drLog">' + drLogHtml(k) + '</div>';
};

const paintDrawer = () => {
  const d = $('dr');
  if (!d || !drKey) return;
  const h = drawerHtml(drKey);
  if (!h) return closeDrawer();
  const keep = d.querySelector('.dr-in') ? d.querySelector('.dr-in').scrollTop : 0;
  d.querySelector('.dr-in').innerHTML = h;
  d.querySelector('.dr-in').scrollTop = keep;
};

export const openDrawer = k => {
  drKey = k;
  if (hasPerm('viewLog') && !logWatching) {
    logWatching = true;
    watchLog(r => {
      logRows = r;
      const l = $('drLog');
      if (l && drKey) l.innerHTML = drLogHtml(drKey);
    });
  }
  $('dr').classList.add('open');
  paintDrawer();
};

export const closeDrawer = () => {
  drKey = '';
  const d = $('dr');
  if (d) d.classList.remove('open');
};

window.openDrawer = openDrawer;
window.closeDrawer = closeDrawer;
window.grpOf_ = grpOf;

export const setFilter = (k, v) => {
  FLT[k] = v;
  render();
};

export const render = () => {
  const q = ($('q').value || '').toLowerCase();
  const hay = b =>
    (b.code + ' ' + blkOf(b) + ' ' + b.name + ' ' + (b.country || '') + ' ' + (b.finish || '') + ' ' +
      (b.cust || '') + ' ' + (b.rcpt || '') + ' ' + (b.contact || '') + ' ' + (b.notes || '') + ' ' +
      (b.bnotes || '') + ' ' + b.date + ' ' + b.length + ' ' + b.width + ' ' +
      (b.raw ? 'خام ' : 'مصنع ') + STATUS[statusOf(b)]).toLowerCase();
  const rows = state.data
    .map((b, i) => [b, i])
    .filter(([b]) => !q || hay(b).includes(q))
    .filter(([b]) => !FLT.st || statusOf(b) === FLT.st)
    .filter(([b]) => !FLT.mode || (FLT.mode === 'raw' ? b.raw : !b.raw));
  const seen = {}, gs = [];
  rows.forEach(([b]) => {
    const k = blkOf(b);
    if (!seen[k]) {
      seen[k] = 1;
      gs.push(state.data.filter(x => blkOf(x) === k));
    }
  });
  if ($('cards')) $('cards').innerHTML = cardsHtml(gs);
  if ($('cardsN')) $('cardsN').textContent = gs.length + ' بلوك';
  if ($('stkSum')) {
    const av = rows.filter(([b]) => statusOf(b) === 'available').map(([b]) => b);
    $('stkSum').textContent = gs.length + ' بلوكات · ' + av.filter(x => !x.raw).length + ' طولات متاحة · ' + f1(totArea(av.filter(x => !x.raw))) + ' م²';
  }
  $('bsum').innerHTML =
    '<tr><th>كود البلوك</th><th>الاسم</th><th>بلد المنشأ</th><th>الحجم م³</th><th>التصنيع</th><th>عدد الطولات</th><th>المساحة م²</th>' +
    (hasPerm('viewPrice') ? '<th>السعر</th><th>التكلفة</th>' : '') +
    '<th>الحالة</th><th>اسم العميل</th><th></th></tr>' +
    gs.map(g => {
      const b = g[0], k = esc(blkOf(b));
      const cs = [...new Set(g.map(x => x.cust).filter(Boolean))].map(esc).join(' ، ');
      return (
        '<tr><td>' + k + '</td><td>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</td><td>' +
        esc(b.country || '-') + '</td><td>' + (b.vol || '-') + '</td><td>' + (b.raw ? 'خام' : 'مصنع') + '</td><td>' +
        (b.raw ? '—' : g.length) + '</td><td>' + (b.raw ? '—' : totArea(g)) + '</td>' +
        (hasPerm('viewPrice') ? '<td>' + money(b.price) + '</td><td>' + money(b.cost) + '</td>' : '') +
        '<td>' + bdg(g) + '</td><td>' +
        (cs || '-') + '</td><td><button class="btn sec sm" onclick="tab(2);lookup(\'' + k + '\')">عرض</button> ' +
        '<button class="btn sec sm" onclick="printBlock(\'' + k + '\')">طباعة</button></td></tr>'
      );
    }).join('');
  $('tbl').innerHTML =
    '<tr><th>الكود</th><th>كود البلوك</th><th>رقم الطولة</th><th>الاسم</th><th>بلد المنشأ</th><th>السمك</th><th>الطول</th><th>الارتفاع</th><th>المساحة م²</th><th>Finish</th>' +
    (hasPerm('viewPrice') ? '<th>السعر</th><th>التكلفة</th>' : '') +
    '<th>التاريخ</th><th>ملاحظات</th><th>رقم الإيصال</th><th>اسم العميل</th><th>تواصل العميل</th><th>الحالة</th><th></th></tr>' +
    rows.map(([b, i]) => {
      let act = '<button class="btn sec sm" onclick="printLabels([data[' + i + ']])">طباعة QR</button>';
      if (hasPerm('exportData')) act += ' <button class="btn sec sm" onclick="exportX(\'' + esc(blkOf(b)) + '\')">Excel</button>';
      if (hasPerm('editBlock')) act += ' <button class="btn sec sm" onclick="edit(' + i + ')">تعديل</button>';
      if (hasPerm('delBlock')) act += ' <button class="btn sec sm" onclick="del(' + i + ')">حذف</button>';
      const r = b.raw;
      return (
        '<tr><td>' + esc(b.code) + '</td><td>' + esc(blkOf(b)) + '</td><td>' + (r ? '—' : pcOf(b)) + '</td><td>' +
        esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</td><td>' + esc(b.country || '-') + '</td><td>' +
        (r ? '—' : (b.thick || '-')) + '</td><td>' + (r ? '—' : b.length) + '</td><td>' + (r ? '—' : b.width) + '</td><td>' +
        (r ? '—' : (b.area ?? ar(b.length, b.width))) + '</td><td>' + esc(b.finish || '-') + '</td>' +
        (hasPerm('viewPrice') ? '<td>' + money(b.price) + '</td><td>' + money(b.cost) + '</td>' : '') +
        '<td>' + esc(b.date) + '</td><td>' + esc(r ? b.bnotes : b.notes) + '</td><td>' + esc(b.rcpt || '-') + '</td><td>' +
        esc(b.cust || '-') + '</td><td>' + esc(b.contact || '-') + '</td><td>' + sel(b, 2) + '</td><td>' + act + '</td></tr>'
      );
    }).join('');
  paintDrawer();
};

let ei = -1, di = -1;

export const edit = i => {
  if (!hasPerm('editBlock')) {
    alert('ماعندكش صلاحية تعديل البلوكات');
    return;
  }
  const b = state.data[i];
  ei = i;
  $('en').value = b.name;
  $('ec').value = b.country || '';
  $('ebl').value = b.bl || '';
  $('ebw').value = b.bw || '';
  $('ebh').value = b.bh || '';
  $('ebn').value = b.bnotes || '';
  $('ecu').value = b.cust || '';
  $('ercpt').value = b.rcpt || '';
  $('econ').value = b.contact || '';
  $('eSlab').classList.toggle('hide', !!b.raw);
  $('el').value = b.length;
  $('ew').value = b.width;
  $('et').value = b.thick || '';
  $('ef').value = b.finish || '';
  $('eo').value = b.notes || '';
  $('ePriceWrap').classList.toggle('hide', !hasPerm('editPrice'));
  $('eCostWrap').classList.toggle('hide', !hasPerm('editPrice'));
  $('ePrice').value = b.price || '';
  $('eCost').value = b.cost || '';
  $('em').textContent = '';
  $('ed').style.display = 'flex';
};

export const saveEdit = () => {
  const b = state.data[ei], n = $('en').value.trim();
  const bl = +$('ebl').value || 0, bw = +$('ebw').value || 0, bh = +$('ebh').value || 0;
  if (!n) {
    $('em').textContent = 'اكتب اسم البلوك';
    return;
  }
  if ((bl || bw || bh) && !(bl && bw && bh)) {
    $('em').textContent = 'اكتب الطول والعرض والارتفاع للبلوك كلهم';
    return;
  }
  if (b.raw && !(bl && bw && bh)) {
    $('em').textContent = 'اكتب أبعاد البلوك';
    return;
  }
  let l = 0, w = 0;
  if (!b.raw) {
    l = +$('el').value;
    w = +$('ew').value;
    if (!l || !w) {
      $('em').textContent = 'اكتب طول وارتفاع الطولة';
      return;
    }
  }
  const bk = blkOf(b);
  state.data.forEach(x => {
    if (blkOf(x) === bk)
      Object.assign(x, {
        name: n, country: $('ec').value.trim(), bl, bw, bh,
        vol: bl && bw && bh ? vol(bl, bw, bh) : 0, bnotes: $('ebn').value.trim(),
      });
  });
  b.cust = $('ecu').value.trim();
  b.rcpt = $('ercpt').value.trim();
  b.contact = $('econ').value.trim();
  if (!b.raw)
    Object.assign(b, { length: l, width: w, thick: +$('et').value || 0, area: ar(l, w) || 0, finish: $('ef').value.trim(), notes: $('eo').value });
  if (hasPerm('editPrice')) {
    const pv = +$('ePrice').value || 0, cv = +$('eCost').value || 0;
    state.data.forEach(x => {
      if (blkOf(x) === bk) {
        x.price = pv;
        x.cost = cv;
      }
    });
  }
  saveBlocks();
  logAction('edit', 'عدّل بيانات ' + b.code, b.code);
  render();
  $('ed').style.display = 'none';
};

export const del = i => {
  if (!hasPerm('delBlock')) {
    alert('ماعندكش صلاحية حذف البلوكات');
    return;
  }
  di = i;
  $('dt').textContent = 'حذف ' + state.data[i].code + ' (' + state.data[i].name + ')؟ مش هتقدر ترجعه.';
  $('dl').style.display = 'flex';
};

export const doDel = () => {
  const code = state.data[di].code;
  const bk = blkOf(state.data[di]);
  state.data.splice(di, 1);
  const gl = state.data.filter(x => blkOf(x) === bk);
  gl.forEach(x => (x.pieces = gl.length));
  saveBlocks();
  logAction('delete', 'حذف ' + code, code);
  render();
  $('dl').style.display = 'none';
};

let soCode = '', soM = 0;

export const openSale = (c, m) => {
  const b = state.data.find(x => x.code === c);
  if (!b) return;
  soCode = c;
  soM = m;
  $('soT').textContent = (b.raw ? 'بلوك ' : 'طولة ') + c;
  $('sr').value = b.rcpt || '';
  $('sn').value = b.cust || '';
  $('sc').value = b.contact || '';
  $('so').style.display = 'flex';
};

export const saveSale = () => {
  const b = state.data.find(x => x.code === soCode);
  if (b) {
    b.rcpt = $('sr').value.trim();
    b.cust = $('sn').value.trim();
    b.contact = $('sc').value.trim();
    saveBlocks();
    if (b.cust || b.rcpt) logAction('sale', 'سجّل بيانات بيع ' + b.code + (b.cust ? ' — العميل: ' + b.cust : ''), b.code);
    render();
    if (soM === 1) lookup(soCode);
    else if (soM !== 2) showBlock(state.data.filter(x => blkOf(x) === blkOf(b)));
  }
  $('so').style.display = 'none';
};

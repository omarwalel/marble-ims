// شاشة إدارة البيانات: السجل الكامل، البحث، التعديل، الحذف، بيانات البيع
import { state, saveBlocks } from '../core/store.js';
import { $, msg, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { blkOf, pcOf, ar, vol, totArea, bdg } from '../domain/blocks.js';
import { sel } from './common.js';
import { lookup, showBlock } from './scan.js';

export const render = () => {
  const q = ($('q').value || '').toLowerCase();
  const hay = b =>
    (b.code + ' ' + blkOf(b) + ' ' + b.name + ' ' + (b.country || '') + ' ' + (b.finish || '') + ' ' +
      (b.cust || '') + ' ' + (b.rcpt || '') + ' ' + (b.contact || '') + ' ' + (b.notes || '') + ' ' +
      (b.bnotes || '') + ' ' + b.date + ' ' + b.length + ' ' + b.width + ' ' +
      (b.raw ? 'خام ' : 'مصنع ') + (b.sold ? 'مباع' : 'متاح')).toLowerCase();
  const rows = state.data.map((b, i) => [b, i]).filter(([b]) => !q || hay(b).includes(q));
  const seen = {}, gs = [];
  rows.forEach(([b]) => {
    const k = blkOf(b);
    if (!seen[k]) {
      seen[k] = 1;
      gs.push(state.data.filter(x => blkOf(x) === k));
    }
  });
  $('bsum').innerHTML =
    '<tr><th>كود البلوك</th><th>الاسم</th><th>بلد المنشأ</th><th>الحجم م³</th><th>التصنيع</th><th>عدد الطولات</th><th>المساحة م²</th><th>الحالة</th><th>اسم العميل</th><th></th></tr>' +
    gs.map(g => {
      const b = g[0], k = esc(blkOf(b));
      const cs = [...new Set(g.map(x => x.cust).filter(Boolean))].map(esc).join(' ، ');
      return (
        '<tr><td>' + k + '</td><td>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</td><td>' +
        esc(b.country || '-') + '</td><td>' + (b.vol || '-') + '</td><td>' + (b.raw ? 'خام' : 'مصنع') + '</td><td>' +
        (b.raw ? '—' : g.length) + '</td><td>' + (b.raw ? '—' : totArea(g)) + '</td><td>' + bdg(g) + '</td><td>' +
        (cs || '-') + '</td><td><button class="btn sec sm" onclick="tab(2);lookup(\'' + k + '\')">عرض</button> ' +
        '<button class="btn sec sm" onclick="printBlock(\'' + k + '\')">طباعة</button></td></tr>'
      );
    }).join('');
  $('tbl').innerHTML =
    '<tr><th>الكود</th><th>كود البلوك</th><th>رقم الطولة</th><th>الاسم</th><th>بلد المنشأ</th><th>الطول</th><th>العرض</th><th>المساحة م²</th><th>Finish</th><th>التاريخ</th><th>ملاحظات</th><th>رقم الإيصال</th><th>اسم العميل</th><th>تواصل العميل</th><th>الحالة</th><th></th></tr>' +
    rows.map(([b, i]) => {
      let act = '<button class="btn sec sm" onclick="printLabels([data[' + i + ']])">طباعة QR</button>';
      if (hasPerm('exportData')) act += ' <button class="btn sec sm" onclick="exportX(\'' + esc(blkOf(b)) + '\')">Excel</button>';
      if (hasPerm('editBlock')) act += ' <button class="btn sec sm" onclick="edit(' + i + ')">تعديل</button>';
      if (hasPerm('delBlock')) act += ' <button class="btn sec sm" onclick="del(' + i + ')">حذف</button>';
      const r = b.raw;
      return (
        '<tr><td>' + esc(b.code) + '</td><td>' + esc(blkOf(b)) + '</td><td>' + (r ? '—' : pcOf(b)) + '</td><td>' +
        esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</td><td>' + esc(b.country || '-') + '</td><td>' +
        (r ? '—' : b.length) + '</td><td>' + (r ? '—' : b.width) + '</td><td>' +
        (r ? '—' : (b.area ?? ar(b.length, b.width))) + '</td><td>' + esc(b.finish || '-') + '</td><td>' +
        esc(b.date) + '</td><td>' + esc(r ? b.bnotes : b.notes) + '</td><td>' + esc(b.rcpt || '-') + '</td><td>' +
        esc(b.cust || '-') + '</td><td>' + esc(b.contact || '-') + '</td><td>' + sel(b, 2) + '</td><td>' + act + '</td></tr>'
      );
    }).join('');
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
  $('ef').value = b.finish || '';
  $('eo').value = b.notes || '';
  $('ePriceWrap').classList.toggle('hide', !hasPerm('editPrice'));
  $('ePrice').value = b.price || '';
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
      $('em').textContent = 'اكتب طول وعرض الطولة';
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
    Object.assign(b, { length: l, width: w, area: ar(l, w) || 0, finish: $('ef').value.trim(), notes: $('eo').value });
  if (hasPerm('editPrice')) {
    const pv = +$('ePrice').value || 0;
    state.data.forEach(x => {
      if (blkOf(x) === bk) x.price = pv;
    });
  }
  saveBlocks();
  render();
  $('ed').style.display = 'none';
};

export const del = i => {
  if (!hasPerm('delBlock')) {
    alert('ماعندكش صلاحية حذف البلوكات');
    return;
  }
  di = i;
  $('dt').textContent = 'حذف ' + state.data[i].code + ' (' + state.data[i].name + ')؟';
  $('dl').style.display = 'flex';
};

export const doDel = () => {
  const bk = blkOf(state.data[di]);
  state.data.splice(di, 1);
  const gl = state.data.filter(x => blkOf(x) === bk);
  gl.forEach(x => (x.pieces = gl.length));
  saveBlocks();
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
    render();
    if (soM === 1) lookup(soCode);
    else if (soM !== 2) showBlock(state.data.filter(x => blkOf(x) === blkOf(b)));
  }
  $('so').style.display = 'none';
};

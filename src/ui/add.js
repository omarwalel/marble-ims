// شاشة إضافة المخزون: نموذج البلوك، الطولات، الحفظ
import { state, saveBlocks } from '../core/store.js';
import { $, msg, esc, m2 } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { vol, ar, blkOf, nextCode, setStatus } from '../domain/blocks.js';
import { logAction } from '../services/firebase.js';
import { printLabels } from './print.js';
import { render } from './records.js';

let bnoAuto = true;
let lastAuto = '';
let MODE = 'fact';
let saleOpen = false;

export const dupNote = () => {
  const bi = $('bno');
  if (bnoAuto || !bi.value.trim() || bi.value === lastAuto) {
    const c = nextCode(state.data, $('name').value.trim());
    bi.value = c;
    lastAuto = c;
    bnoAuto = true;
  }
  updateTop();
  const n = $('name').value.trim();
  if (!n) {
    $('dup').innerHTML = '';
    return;
  }
  const c = new Set(state.data.filter(b => b.name === n).map(b => b.blk || b.code.replace(/-\d+$/, ''))).size;
  $('dup').innerHTML = c
    ? '<div class="msg er">الاسم ده موجود ' + c + ' مرة قبل كده — هيتسجل كبلوك رقم #' + (c + 1) + ' بـ ID جديد</div>'
    : '';
};

export const updateTop = () => {
  const n = $('name').value.trim();
  $('top').innerHTML =
    '<div>اسم البلوك: <b>' + (esc(n) || '—') + '</b></div><div>كود البلوك: <b>' +
    esc($('bno').value.trim() || nextCode(state.data, n)) + '</b></div>';
  updCodes();
};

export const calcVol = () => {
  const l = +$('bl').value, w = +$('bw').value, h = +$('bh').value;
  $('vol').innerHTML =
    l && w && h
      ? 'الأبعاد بالمتر المكعب: <b>' + vol(l, w, h) + '</b> م³ &nbsp;<span style="color:var(--mut)" dir="ltr">(' +
        m2(l) + ' × ' + m2(w) + ' × ' + m2(h) + ' m)</span>'
      : 'الأبعاد بالمتر المكعب: <b>—</b>';
};

export const calcArea = el => {
  const p = el.closest('.pc'), all = [...document.querySelectorAll('.pc')];
  p.querySelector('.ar').value = ar(p.querySelector('.ln').value, p.querySelector('.wd').value);
  if (p === all[0]) {
    ['ln', 'wd', 'fn'].forEach(c => {
      const v = p.querySelector('.' + c).value;
      all.slice(1).forEach(q => {
        const e = q.querySelector('.' + c);
        if (e.dataset.auto === '1' || e.value === '') {
          e.value = v;
          e.dataset.auto = '1';
        }
      });
    });
    all.slice(1).forEach(q => {
      q.querySelector('.ar').value = ar(q.querySelector('.ln').value, q.querySelector('.wd').value);
    });
  } else {
    el.dataset.auto = '';
  }
};

export const setMode = m => {
  MODE = m;
  $('mF').classList.toggle('on', m === 'fact');
  $('mR').classList.toggle('on', m === 'raw');
  $('factBox').classList.toggle('hide', m !== 'fact');
};

export const toggleSale = () => {
  const sold = $('bstat').value === '1';
  $('saleBox').classList.toggle('hide', !(sold || saleOpen));
  $('saleToggle').classList.toggle('hide', sold || saleOpen);
};

export const openSaleBox = () => {
  saleOpen = true;
  toggleSale();
};

export const updCodes = () => {
  const b = ($('bno').value.trim() || nextCode(state.data, $('name').value.trim())).replace(/\s+/g, '');
  document.querySelectorAll('.pcode').forEach((e, i) => (e.textContent = b + '-' + (i + 1)));
};

export const buildLens = () => {
  const n = Math.max(1, Math.min(200, +$('cnt').value || 1)), c = $('lens');
  const old = [...c.querySelectorAll('.pc')].map(p => {
    const a = p.querySelector('.ln'), b = p.querySelector('.wd'), f = p.querySelector('.fn');
    return { l: a.value, w: b.value, f: f.value, n: p.querySelector('.nt').value, al: a.dataset.auto, aw: b.dataset.auto, af: f.dataset.auto };
  });
  c.innerHTML = '';
  const au = (i, k) => i > 0 && (!old[i] || old[i]['a' + k] === '1');
  const val = (i, k) => (au(i, k) ? (old[0] ? old[0][k] : '') : old[i] ? old[i][k] : '');
  const at = (i, k) => (au(i, k) ? ' data-auto="1"' : '');
  const inp = (cls, lab, i, k) =>
    '<div><label>' + lab + '</label><input type="number" step="any" inputmode="decimal" class="' + cls + '"' +
    at(i, k) + ' oninput="calcArea(this)" value="' + val(i, k) + '"></div>';
  for (let i = 0; i < n; i++)
    c.insertAdjacentHTML(
      'beforeend',
      '<div class="full pc card" style="margin:0"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>طولة رقم ' +
        (i + 1) + '</b><span>كود الطولة: <b class="pcode" dir="ltr"></b></span></div><div class="grid" style="grid-template-columns:1fr 1fr 1fr;margin-top:6px">' +
        inp('ln', 'الطول (سم)', i, 'l') + inp('wd', 'العرض (سم)', i, 'w') +
        '<div><label>المساحة (م²) — تلقائي</label><input class="ar" readonly value="' + ar(val(i, 'l'), val(i, 'w')) + '"></div>' +
        '<div><label>Finish</label><input class="fn"' + at(i, 'f') + ' oninput="calcArea(this)" value="' + esc(val(i, 'f')) + '"></div>' +
        '<div style="grid-column:span 2"><label>ملاحظات هذه الطولة (اختياري)</label><input class="nt" value="' + esc(old[i] ? old[i].n : '') + '"></div></div></div>'
    );
  updCodes();
};

export const addBlock = noPrint => {
  if (!hasPerm('addBlock')) {
    msg('m1', 'ماعندكش صلاحية إضافة مخزون', 'er');
    return;
  }
  const name = $('name').value.trim(), country = $('country').value.trim();
  const bl = +$('bl').value || 0, bw = +$('bw').value || 0, bh = +$('bh').value || 0;
  if (!name) {
    msg('m1', 'اكتب اسم البلوك', 'er');
    return;
  }
  if (!country) {
    msg('m1', 'اكتب بلد المنشأ', 'er');
    return;
  }
  if (!bl || !bw || !bh) {
    msg('m1', 'اكتب الطول والعرض والارتفاع بتوع البلوك', 'er');
    return;
  }
  const base = ($('bno').value.trim() || nextCode(state.data, name)).replace(/\s+/g, '');
  if (!/^[A-Za-z0-9-]+$/.test(base)) {
    msg('m1', 'كود البلوك لازم يكون حروف إنجليزي وأرقام بس (عشان الباركود)', 'er');
    return;
  }
  if (state.data.some(b => blkOf(b) === base || b.code === base)) {
    msg('m1', 'كود البلوك ' + base + ' مستخدم قبل كده، اختار كود تاني', 'er');
    return;
  }
  const serial = new Set(state.data.filter(b => b.name === name).map(b => b.blk || b.code.replace(/-\d+$/, ''))).size + 1;
  const stVal = $('bstat').value === '2' ? 'reserved' : $('bstat').value === '1' ? 'sold' : 'available';
  const cust = $('cust').value.trim(), rcpt = $('rcpt').value.trim(), contact = $('contact').value.trim();
  const price = +$('bprice').value || 0, cost = +$('bcost').value || 0;
  const common = { price, cost, blk: base, serial, name, country, bl, bw, bh, vol: vol(bl, bw, bh), date: $('date').value, bnotes: $('bnotes').value.trim(), status: stVal, sold: stVal === 'sold', cust, rcpt, contact };
  let list;
  if (MODE === 'raw') {
    list = [Object.assign({ code: base, piece: 1, pieces: 0, raw: true, length: 0, width: 0, area: 0, notes: '' }, common)];
  } else {
    const ps = [...document.querySelectorAll('.pc')].map(p => ({
      l: +p.querySelector('.ln').value,
      w: +p.querySelector('.wd').value || 0,
      n: p.querySelector('.nt').value,
      f: p.querySelector('.fn').value.trim(),
    }));
    if (!ps.length || ps.some(p => !p.l || !p.w)) {
      msg('m1', 'اكتب طول وعرض كل طولة', 'er');
      return;
    }
    list = ps.map((p, i) =>
      Object.assign({ code: base + '-' + (i + 1), piece: i + 1, pieces: ps.length, length: p.l, width: p.w, area: ar(p.l, p.w) || 0, finish: p.f, notes: p.n }, common)
    );
  }
  list.forEach(b => setStatus(b, stVal));
  list.forEach(b => state.data.push(b));
  saveBlocks();
  logAction('add', MODE === 'raw' ? 'أضاف بلوك خام ' + base : 'أضاف بلوك ' + base + ' (' + list.length + ' طولة)', base);
  render();
  msg('m1', MODE === 'raw' ? 'تم الحفظ — بلوك خام، كود: ' + base : 'تم الحفظ — ' + list.length + ' طولة/باركود: ' + list.map(b => b.code).join(' ، '));
  ['name', 'country', 'bl', 'bw', 'bh', 'bnotes'].forEach(k => ($(k).value = ''));
  $('dup').innerHTML = '';
  bnoAuto = true;
  $('bno').value = nextCode(state.data, '');
  lastAuto = $('bno').value;
  updateTop();
  calcVol();
  $('cnt').value = 1;
  $('lens').innerHTML = '';
  buildLens();
  ['cust', 'rcpt', 'contact', 'bprice', 'bcost'].forEach(k => ($(k).value = ''));
  $('bstat').value = '0';
  saleOpen = false;
  toggleSale();
  if (!noPrint) printLabels(list, true);
};

// تهيئة النموذج عند فتح التطبيق
export const initAddForm = () => {
  $('date').value = new Date().toISOString().slice(0, 10);
  buildLens();
  $('bno').value = nextCode(state.data, '');
  lastAuto = $('bno').value;
  updateTop();
  calcVol();
  setMode('fact');
  toggleSale();
};

// يستخدمها حقل كود البلوك عند الكتابة اليدوية (inline handler في index.html)
export const noteManualCode = el => {
  bnoAuto = !el.value.trim();
  updateTop();
};

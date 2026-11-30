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
// بيانات العميل: مفتوحة ولا مقفولة. بتتفتح لوحدها لما الحالة تبقى محجوز أو مباع،
// والزرار بيقفلها ويفتحها تاني.
let custOpen = false;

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
    ['ln', 'wd', 'fn', 'tk'].forEach(c => {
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

const applyCust = () => {
  $('saleBox').classList.toggle('hide', !custOpen);
  $('saleToggle').classList.remove('hide');
  const b = $('saleToggle').querySelector('button');
  if (b) b.textContent = custOpen ? 'إخفاء بيانات العميل' : 'إضافة بيانات عميل';
};

// بيتنادى عند تغيير الحالة: محجوز أو مباع = بيانات العميل مفتوحة
export const toggleSale = () => {
  const v = $('bstat').value;
  custOpen = v === '1' || v === '2';
  applyCust();
};

// سعر البلوك فوق بيملا أسعار الطولات اللي لسه ماتلمستش
export const syncPrices = () => {
  [['bprice', '.pr'], ['bcost', '.cs']].forEach(([bid, cls]) => {
    const bv = $(bid).value;
    document.querySelectorAll('.pc').forEach(p => {
      const e = p.querySelector(cls);
      if (e && e.dataset.auto === '1') e.value = bv;
    });
  });
};

// لما الطولة يتكتب لها سعر بنفسها، بتبطل تاخد سعر البلوك
export const notePiecePrice = el => {
  el.dataset.auto = '';
};

// زرار «إضافة بيانات عميل»: يفتح ويقفل
export const toggleCust = () => {
  custOpen = !custOpen;
  applyCust();
};

export const updCodes = () => {
  const b = ($('bno').value.trim() || nextCode(state.data, $('name').value.trim())).replace(/\s+/g, '');
  document.querySelectorAll('.pcode').forEach((e, i) => (e.textContent = b + '-' + (i + 1)));
};

export const buildLens = () => {
  const n = Math.max(1, Math.min(200, +$('cnt').value || 1)), c = $('lens');
  const old = [...c.querySelectorAll('.pc')].map(p => {
    const a = p.querySelector('.ln'), b = p.querySelector('.wd'), f = p.querySelector('.fn');
    const pr = p.querySelector('.pr'), cs = p.querySelector('.cs'), tk = p.querySelector('.tk');
    return {
      t: tk ? tk.value : '', at: tk ? tk.dataset.auto : '',
      x: [...p.querySelectorAll('.fxi')].map(e => e.value), z: p.querySelector('.cz') ? p.querySelector('.cz').value : '',
      l: a.value, w: b.value, f: f.value, n: p.querySelector('.nt').value,
      p: pr ? pr.value : '', c: cs ? cs.value : '',
      al: a.dataset.auto, aw: b.dataset.auto, af: f.dataset.auto,
      ap: pr ? pr.dataset.auto : '', ac: cs ? cs.dataset.auto : '',
    };
  });
  c.innerHTML = '';
  const au = (i, k) => i > 0 && (!old[i] || old[i]['a' + k] === '1');
  const val = (i, k) => (au(i, k) ? (old[0] ? old[0][k] : '') : old[i] ? old[i][k] : '');
  const at = (i, k) => (au(i, k) ? ' data-auto="1"' : '');
  const inp = (cls, lab, i, k) =>
    '<div><label>' + lab + '</label><input type="number" step="any" inputmode="decimal" class="' + cls + '"' +
    at(i, k) + ' oninput="calcArea(this)" value="' + val(i, k) + '"></div>';
  // السعر والتكلفة لكل طولة على حدة (بالجنيه)، والافتراضي بييجي من سعر البلوك
  const auM = (i, k) => (i > 0 ? au(i, k) : !old[0] || old[0]['a' + k] === '1');
  const money = (cls, lab, i, k) =>
    '<div class="pcprice"><label>' + lab + '</label><div style="position:relative"><input type="number" step="any" min="0" inputmode="decimal" class="' +
    cls + '"' + (auM(i, k) ? ' data-auto="1"' : '') + ' oninput="notePiecePrice(this)" value="' + val(i, k) +
    '"><span class="curu">جنيه</span></div></div>';
  for (let i = 0; i < n; i++)
    c.insertAdjacentHTML(
      'beforeend',
      '<div class="full pc card" style="margin:0"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>طولة رقم ' +
        (i + 1) + '</b><span>كود الطولة: <b class="pcode" dir="ltr"></b></span></div><div class="grid" style="grid-template-columns:1fr 1fr 1fr;margin-top:6px">' +
        inp('tk', 'السمك (سم)', i, 't') + inp('ln', 'الطول (سم)', i, 'l') + inp('wd', 'الارتفاع (سم)', i, 'w') +
        '<div><label>المساحة (م²) — تلقائي</label><input class="ar" readonly value="' + ar(val(i, 'l'), val(i, 'w')) + '"></div>' +
        '<div><label>Finish</label><input class="fn"' + at(i, 'f') + ' oninput="calcArea(this)" value="' + esc(val(i, 'f')) + '"></div>' +
        '<div style="grid-column:1/-1"><label>Finish إضافية (اختياري)</label><div class="fx">' +
        (old[i] ? old[i].x : []).map(v => '<input class="fxi" style="margin-bottom:6px" value="' + esc(v) + '">').join('') +
        '</div><button type="button" class="btn sec sm" onclick="this.previousElementSibling.insertAdjacentHTML(\'beforeend\',\'<input class=&quot;fxi&quot; style=&quot;margin-bottom:6px&quot;>\')">+ إضافة finish</button></div>' +
        '<div style="grid-column:1/-1"><label>تقطيع لمقاسات (اختياري)</label><input class="cz" placeholder="مثال: 60×60 سم" value="' + esc(old[i] ? old[i].z : '') + '"></div>' +
        money('pr', 'السعر', i, 'p') + money('cs', 'سعر التكلفة', i, 'c') +
        '<div style="grid-column:1/-1"><label>ملاحظات هذه الطولة (اختياري)</label><input class="nt" value="' + esc(old[i] ? old[i].n : '') + '"></div></div></div>'
    );
  const same = $('same');
  c.querySelectorAll('.pc').forEach((p, i) => p.classList.toggle('hide', i > 0 && !!same && same.checked));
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
      t: +(p.querySelector('.tk') || {}).value || 0,
      n: p.querySelector('.nt').value,
      f: [p.querySelector('.fn').value, ...[...p.querySelectorAll('.fxi')].map(e => e.value)].map(v => v.trim()).filter(Boolean).join(' + '),
      z: (p.querySelector('.cz') ? p.querySelector('.cz').value : '').trim(),
      pr: (p.querySelector('.pr') ? +p.querySelector('.pr').value : 0) || price,
      cs: (p.querySelector('.cs') ? +p.querySelector('.cs').value : 0) || cost,
    }));
    // لو «كل الطولات بنفس البيانات»: الـ Finish والتقطيع بتاع الطولة الأولى بيتطبق على الكل
    if ($('same') && $('same').checked) ps.forEach((p, i) => { if (i) { p.f = ps[0].f; p.z = ps[0].z; } });
    if (!ps.length || ps.some(p => !p.l || !p.w)) {
      msg('m1', 'اكتب طول وارتفاع كل طولة', 'er');
      return;
    }
    list = ps.map((p, i) =>
      Object.assign({}, common, {
        code: base + '-' + (i + 1), piece: i + 1, pieces: ps.length, length: p.l, width: p.w, thick: p.t, cutsize: p.z,
        area: ar(p.l, p.w) || 0, finish: p.f, notes: p.n, price: p.pr, cost: p.cs,
      })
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

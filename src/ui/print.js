// ملصقات الباركود والطباعة (تعتمد على مكتبة qrcode العالمية)
import { state } from '../core/store.js';
import { $, esc } from '../core/utils.js';
import { blkOf, pcOf, statusLabel, blkStatus } from '../domain/blocks.js';
import { qrData, qrBlock } from '../domain/qr.js';

export const qrSVG = t => {
  try {
    if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8'])
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, t.length > 200 ? 'L' : 'M');
    q.addData(t);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch (e) {
    return '';
  }
};

const row = (k, v) => '<div>' + k + ': <b>' + v + '</b></div>';
const mfg = b => (b.raw ? 'خام' : 'مصنع');
const num = x => (x === undefined || x === null || x === '' ? '' : String(+(+x).toFixed(3)));
const sizeRow = b =>
  b.length && b.width ? row('المقاس', '<span dir="ltr">' + num(b.length) + ' × ' + num(b.width) + '</span> سم') : '';
const totalAreaRow = g =>
  row('إجمالي المساحة', num(g.reduce((s, x) => s + (+(x.area || (x.length * x.width) / 1e4) || 0), 0)) + ' م²');

// ملصق الطولة: اسم البلوك، رقم الطولة من كام، كودها، الـ Finish، المنشأ، حالة البيع وحالة التصنيع (من غير أي سعر أو تكلفة)
export const labelHTML = b => {
  if (b.raw) return blockLabelHTML([b]);
  return (
    '<div class="lbl"><b>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</b><div class="qrw">' + qrSVG(qrData(b)) +
    '</div><div class="cd">' + esc(b.code) + '</div>' +
    row('رقم الطولة', pcOf(b) + (b.pieces ? ' من ' + b.pieces : '')) +
    (b.finish ? row('Finish', esc(b.finish)) : '') +
    (b.length && b.width
      ? row('الطول', num(b.length) + ' سم') + row('العرض', num(b.width) + ' سم') +
        (+b.thick > 0 ? row('السمك', num(b.thick) + ' سم') : '') +
        row('المساحة', num(b.area || (b.length * b.width) / 1e4) + ' م²')
      : '') +
    (b.country ? row('المنشأ', esc(b.country)) : '') +
    row('الحالة', esc(statusLabel(b))) +
    row('التصنيع', mfg(b)) + '</div>'
  );
};

// ملصق البلوك: اسم البلوك، كوده، المنشأ، حالة البيع، حالة التصنيع، وعدد الطولات
export const blockLabelHTML = g => {
  const b = g[0];
  return (
    '<div class="lbl"><b>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</b><div class="qrw">' + qrSVG(qrBlock(g)) +
    '</div><div class="cd">' + esc(blkOf(b)) + '</div>' +
    (b.country ? row('المنشأ', esc(b.country)) : '') +
    row('الحالة', esc(blkStatus(g))) +
    row('التصنيع', mfg(b)) +
    (b.raw ? sizeRow(b) : row('عدد الطولات', g.length) + totalAreaRow(g)) + '</div>'
  );
};

// wb=true يضيف ملصقًا جامعًا للبلوك كله قبل ملصقات الطولات
export const printLabels = (list, wb) => {
  const h = (wb ? blockLabelHTML(list) : '') + list.filter(b => !(wb && b.raw)).map(labelHTML).join('');
  $('printArea').innerHTML = h;
  $('ovBody').innerHTML = h;
  $('ovMsg').textContent =
    typeof qrcode === 'undefined' ? 'مكتبة QR ماتحملتش — تأكد من الإنترنت وحدّث الصفحة' : '';
  $('ov').style.display = 'flex';
};

export const printBlock = k => {
  const g = state.data.filter(x => blkOf(x) === k);
  if (g.length) printLabels(g, true);
};

export const printAll = () => {
  if (!state.data.length) return;
  printLabels(state.data);
};

export const doPrint = () => {
  try {
    window.print();
  } catch (e) {
    $('ovMsg').textContent = 'الطباعة مش متاحة هنا. افتح الرابط في المتصفح مباشرة.';
  }
};

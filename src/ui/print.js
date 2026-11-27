// ملصقات الباركود والطباعة (تعتمد على مكتبة qrcode العالمية)
import { state } from '../core/store.js';
import { $, esc } from '../core/utils.js';
import { blkOf, pcOf } from '../domain/blocks.js';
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

export const labelHTML = b => {
  if (b.raw) return blockLabelHTML([b]);
  return (
    '<div class="lbl"><b>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</b> | بلوك: <b dir="ltr">' +
    esc(blkOf(b)) + '</b><div class="qrw">' + qrSVG(qrData(b)) + '</div><div class="cd">' + esc(b.code) +
    '</div><div>طولة رقم: <b>' + pcOf(b) + '</b>' + (b.pieces ? ' من ' + b.pieces : '') + '</div>' +
    (b.finish ? '<div>Finish: <b>' + esc(b.finish) + '</b></div>' : '') + '</div>'
  );
};

export const blockLabelHTML = g => {
  const b = g[0];
  return (
    '<div class="lbl"><b>' + esc(b.name) + (b.serial ? ' #' + b.serial : '') + '</b>' +
    (b.country ? ' | ' + esc(b.country) : '') + '<div class="qrw">' + qrSVG(qrBlock(g)) + '</div><div class="cd">' +
    esc(blkOf(b)) + '</div>' +
    (b.raw ? '<div><b>خام</b></div>' : '<div>عدد الطولات: <b>' + g.length + '</b></div>') + '</div>'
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

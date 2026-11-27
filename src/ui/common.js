// مكونات عرض مشتركة بين الشاشات: مبدّل حالة البيع
import { state, saveBlocks } from '../core/store.js';
import { msg, esc } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { blkOf } from '../domain/blocks.js';
import { render, openSale } from './records.js';
import { lookup, showBlock } from './scan.js';

// m: 0 افتراضي (من شاشة السجلات)، 1 من نتيجة البحث، 2 من جدول التفاصيل
export const sel = (b, m) => {
  if (!hasPerm('editBlock'))
    return b.sold ? '<span class="bdg r">مباع</span>' : '<span class="bdg g">متاح</span>';
  const c = b.sold ? 'var(--er)' : 'var(--ok)';
  return (
    '<select class="btn sec" style="width:auto;padding:4px 8px;border-color:' + c + ';color:' + c + '" data-c="' +
    esc(b.code) + '" onchange="setSold(this.dataset.c,this.value===\'1\',' + (m || 0) + ')"><option value="0"' +
    (b.sold ? '' : ' selected') + '>متاح</option><option value="1"' + (b.sold ? ' selected' : '') + '>مباع</option></select>'
  );
};

export const setSold = (c, v, m) => {
  try {
    const b = state.data.find(x => x.code === c);
    if (!b) throw new Error('الطولة مش موجودة');
    b.sold = !!v;
    saveBlocks();
    render();
    if (m === 1) lookup(c);
    else if (m !== 2) showBlock(state.data.filter(x => blkOf(x) === blkOf(b)));
    if (v && hasPerm('editBlock')) openSale(c, m);
  } catch (e) {
    msg('res', 'تعذّر تغيير الحالة: ' + esc(e.message), 'er');
  }
};

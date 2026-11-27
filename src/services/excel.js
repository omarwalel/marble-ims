// خدمة Excel: تصدير نسخة احتياطية واسترجاع البيانات (تعتمد على مكتبة XLSX العالمية)
import { state, saveBlocks } from '../core/store.js';
import { storage, KEYS } from '../core/storage.js';
import { $, msg } from '../core/utils.js';
import { hasPerm } from './auth.js';
import { blkOf, pcOf, ar, vol, totArea, blkStatus, nextCode, statusLabel, setStatus } from '../domain/blocks.js';
import { logAction } from './firebase.js';
import { render } from '../ui/records.js';

const fn = s =>
  String(s).replace(/[\\/:*?"<>|\[\]]+/g, ' ').trim().replace(/\s+/g, '_') || 'block';

const fixDate = v => {
  if (typeof v === 'number' && v > 20000 && v < 80000)
    return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v || '') || new Date().toISOString().slice(0, 10);
};

export const exportX = async k => {
  if (!hasPerm('exportData')) {
    msg('m3', 'ماعندكش صلاحية تصدير البيانات', 'er');
    return;
  }
  const src = k ? state.data.filter(x => blkOf(x) === k) : state.data;
  if (!src.length) {
    msg('m3', 'مفيش بيانات', 'er');
    return;
  }
  const showPx = hasPerm('viewPrice');
  const rows = src.map(b => {
    const r = {
      'الكود': b.code, 'رقم البلوك': blkOf(b), 'رقم الطولة': pcOf(b), 'الاسم': b.name,
      'الطول': b.length, 'العرض': b.width, 'المساحة م2': b.area ?? ar(b.length, b.width),
      'التاريخ': b.date, 'ملاحظات': b.notes, 'التسلسل': b.serial || '', 'عدد الطولات': b.pieces || '',
      'الحالة': statusLabel(b), 'رقم الإيصال': b.rcpt || '', 'اسم العميل': b.cust || '',
      'تواصل العميل': b.contact || '', 'النوع': b.raw ? 'خام' : 'مصنع', 'بلد المنشأ': b.country || '',
      'Finish': b.finish || '', 'طول البلوك سم': b.bl || '', 'عرض البلوك سم': b.bw || '',
      'ارتفاع البلوك سم': b.bh || '', 'الحجم م3': b.vol || '', 'ملاحظات البلوك': b.bnotes || '',
    };
    if (showPx) r['السعر'] = b.price || '';
    return r;
  });
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  const groups = [], gm = {};
  src.forEach(b => {
    const key = blkOf(b);
    if (!gm[key]) {
      gm[key] = [];
      groups.push(gm[key]);
    }
    gm[key].push(b);
  });
  const A = b => b.area ?? ar(b.length, b.width);
  const sum = [['رقم البلوك', 'الاسم', 'عدد الطولات', 'إجمالي المساحة م2', 'التاريخ', 'الحالة', 'بلد المنشأ', 'الحجم م3']], org = [];
  groups.forEach(g => {
    const b = g[0], t = totArea(g), nm = b.name + (b.serial ? ' #' + b.serial : '');
    g.sort((x, y) => pcOf(x) - pcOf(y));
    sum.push([blkOf(b), nm, b.raw ? 0 : g.length, t, b.date, blkStatus(g), b.country || '', b.vol || '']);
    org.push(['بلوك: ' + blkOf(b), nm, 'عدد الطولات: ' + g.length, 'إجمالي المساحة: ' + t + ' م2', 'التاريخ: ' + b.date]);
    org.push(
      showPx
        ? ['رقم الطولة', 'الكود', 'الطول (سم)', 'العرض (سم)', 'المساحة م2', 'السعر', 'ملاحظات', 'الحالة']
        : ['رقم الطولة', 'الكود', 'الطول (سم)', 'العرض (سم)', 'المساحة م2', 'ملاحظات', 'الحالة']
    );
    g.forEach(x =>
      org.push(
        showPx
          ? [pcOf(x), x.code, x.length, x.width, A(x), x.price || '', x.notes || '', statusLabel(x)]
          : [pcOf(x), x.code, x.length, x.width, A(x), x.notes || '', statusLabel(x)]
      )
    );
    org.push(['الإجمالي', '', '', '', t, '']);
    org.push([]);
    org.push([]);
  });
  const mk = (aoa, w) => {
    const s = XLSX.utils.aoa_to_sheet(aoa);
    s['!cols'] = w.map(x => ({ wch: x }));
    return s;
  };
  XLSX.utils.book_append_sheet(wb, mk(sum, [14, 22, 12, 18, 14]), 'ملخص البلوكات');
  XLSX.utils.book_append_sheet(wb, mk(org, [16, 18, 20, 26, 18, 30]), 'منظم حسب البلوك');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'البيانات');
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  try {
    const filename = (k ? fn(src[0].name) + '-' + fn(k) : 'blocks-' + new Date().toISOString().slice(0, 10)) + '.xlsx';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/octet-stream' }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1500);
    msg('m3', 'تم التصدير');
    if (!k) {
      storage.setString(KEYS.lastBackup, Date.now());
      bkNote();
    }
  } catch (e) {
    msg('m3', 'فشل التصدير', 'er');
  }
};

export const importX = inp => {
  if (!hasPerm('importData')) {
    msg('m3', 'ماعندكش صلاحية استيراد البيانات', 'er');
    inp.value = '';
    return;
  }
  const f = inp.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames.includes('البيانات') ? 'البيانات' : wb.SheetNames[0]]);
      let add = 0, upd = 0;
      rows.forEach(x => {
        const g = (...k) => {
          for (const a of k) if (x[a] !== undefined && x[a] !== '') return x[a];
          return '';
        };
        const name = String(g('الاسم', 'name', 'Name'));
        if (!name && !g('الكود', 'code')) return;
        const l = +g('الطول', 'length') || 0, w = +g('العرض', 'width') || 0;
        const bad = /['"\\<>&;=|]/g;
        let code = String(g('الكود', 'code', 'Code')).replace(bad, '').trim();
        const rec = { name, length: l, width: w, area: ar(l, w) || 0, date: fixDate(g('التاريخ', 'date')), notes: String(g('ملاحظات', 'notes')) };
        {
          const ct = String(g('بلد المنشأ', 'country'));
          if (ct) rec.country = ct;
          const fz = String(g('Finish', 'الفنيش', 'finish'));
          if (fz) rec.finish = fz;
          const bl = +g('طول البلوك سم', 'bl'), bw = +g('عرض البلوك سم', 'bw'), bh = +g('ارتفاع البلوك سم', 'bh');
          if (bl) rec.bl = bl;
          if (bw) rec.bw = bw;
          if (bh) rec.bh = bh;
          if (bl && bw && bh) rec.vol = vol(bl, bw, bh);
          const bn = String(g('ملاحظات البلوك', 'bnotes'));
          if (bn) rec.bnotes = bn;
          if (String(g('النوع', 'mode')).trim() === 'خام') rec.raw = true;
          const cu = String(g('اسم العميل', 'بيانات العميل', 'cust'));
          if (cu) rec.cust = cu;
          const rc = String(g('رقم الإيصال', 'rcpt'));
          if (rc) rec.rcpt = rc;
          const ct2 = String(g('تواصل العميل', 'contact'));
          if (ct2) rec.contact = ct2;
        }
        if (hasPerm('addPrice') || hasPerm('editPrice')) {
          const pv = +g('السعر', 'price');
          if (pv) rec.price = pv;
        }
        const bk = String(g('رقم البلوك', 'blk')).replace(bad, '').trim(), pc = g('رقم الطولة', 'piece');
        if (bk) rec.blk = bk;
        if (pc) rec.piece = +pc || pc;
        const sr = +g('التسلسل', 'serial'), pcs = +g('عدد الطولات', 'pieces');
        if (sr) rec.serial = sr;
        if (pcs) rec.pieces = pcs;
        const stt = String(g('الحالة', 'status')).trim();
        if (stt) {
          const st = /محجوز|reserved/i.test(stt) ? 'reserved' : /مباع|sold/i.test(stt) ? 'sold' : 'available';
          setStatus(rec, st);
        }
        if (!code && bk) code = pc ? bk + '-' + pc : bk;
        const ex = code && state.data.find(b => b.code === code);
        if (ex) {
          Object.assign(ex, rec);
          upd++;
        } else {
          rec.code = code || nextCode(state.data, name);
          state.data.push(rec);
          add++;
        }
      });
      saveBlocks();
      render();
      logAction('import', 'استورد ملف Excel: إضافة ' + add + ' وتعديل ' + upd);
      msg('m3', 'تم: إضافة ' + add + ' وتعديل ' + upd);
    } catch (err) {
      msg('m3', 'الملف مش مقروء', 'er');
    }
    inp.value = '';
  };
  r.readAsArrayBuffer(f);
};

export const bkNote = () => {
  const e = $('bk');
  if (!e) return;
  const t = +storage.getString(KEYS.lastBackup, '0') || 0;
  const d = t ? Math.floor((Date.now() - t) / 864e5) : -1;
  e.className = 'msg ' + (d >= 0 && d < 7 ? 'ok' : 'er');
  e.textContent =
    d < 0
      ? 'لسه ماعملتش نسخة احتياطية Excel — اضغط زر النسخة الاحتياطية وخزّن الملف عندك'
      : d === 0
        ? 'آخر نسخة احتياطية: النهاردة'
        : 'آخر نسخة احتياطية: من ' + d + ' يوم' + (d >= 7 ? ' — يُفضّل تعمل نسخة جديدة' : '');
};

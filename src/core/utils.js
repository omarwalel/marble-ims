// أدوات عامة مشتركة بين كل الطبقات
export const $ = id => document.getElementById(id);

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// رسالة شاشة: تأكيدات الحفظ والتعديل تختفي لوحدها بعد 5 ثواني، والأخطاء تفضل ظاهرة لحد ما تتبدل
const msgTimers = {};
export const msg = (id, t, c) => {
  const el = $(id);
  if (msgTimers[id]) {
    clearTimeout(msgTimers[id]);
    msgTimers[id] = null;
  }
  if (!t) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = '<div class="msg ' + (c || 'ok') + '">' + t + '</div>';
  if (c !== 'er') {
    const box = el.firstChild;
    msgTimers[id] = setTimeout(() => {
      msgTimers[id] = null;
      box.style.opacity = '0';
      setTimeout(() => {
        if (el.contains(box)) el.innerHTML = '';
      }, 400);
    }, 5000);
  }
};

// تحويل سم إلى متر للعرض
export const m2 = x => +((+x) / 100).toFixed(2);

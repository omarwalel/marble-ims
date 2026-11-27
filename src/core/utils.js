// أدوات عامة مشتركة بين كل الطبقات
export const $ = id => document.getElementById(id);

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const msg = (id, t, c) => {
  $(id).innerHTML = '<div class="msg ' + (c || 'ok') + '">' + t + '</div>';
};

// تحويل سم إلى متر للعرض
export const m2 = x => +((+x) / 100).toFixed(2);

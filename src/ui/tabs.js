// التنقل بين تبويبات التطبيق
import { $ } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { stopCam } from './scan.js';
import { render } from './records.js';
import { renderUsers } from './users.js';
import { renderLog, initLogWatch, renderHome } from './activity.js';
import { state } from '../core/store.js';

export const tab = n => {
  if (n === 0 && !state.currentUser) n = 2;
  if (n === 1 && !hasPerm('addBlock')) n = 2;
  if (n === 4 && !hasPerm('manageUsers')) n = 2;
  if (n === 5 && !hasPerm('viewLog')) n = 2;
  [0, 1, 2, 3, 4, 5].forEach(i => {
    const p = $('p' + i), t = $('t' + i);
    if (p) p.classList.toggle('hide', i !== n);
    if (t) t.classList.toggle('on', i === n);
  });
  if (n !== 2) stopCam();
  if (n === 0) {
    initLogWatch();
    renderHome();
  }
  if (n === 3) render();
  if (n === 2) setTimeout(() => $('scan').focus(), 50);
  if (n === 4) renderUsers();
  if (n === 5) {
    initLogWatch();
    renderLog();
  }
};

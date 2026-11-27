// التنقل بين تبويبات التطبيق الأربعة
import { $ } from '../core/utils.js';
import { hasPerm } from '../services/auth.js';
import { stopCam } from './scan.js';
import { render } from './records.js';
import { renderUsers } from './users.js';

export const tab = n => {
  if (n === 1 && !hasPerm('addBlock')) n = 2;
  if (n === 4 && !hasPerm('manageUsers')) n = 2;
  [1, 2, 3, 4].forEach(i => {
    $('p' + i).classList.toggle('hide', i !== n);
    $('t' + i).classList.toggle('on', i === n);
  });
  if (n !== 2) stopCam();
  if (n === 3) render();
  if (n === 2) setTimeout(() => $('scan').focus(), 50);
  if (n === 4) renderUsers();
};

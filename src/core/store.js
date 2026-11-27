// الحالة المركزية للتطبيق وعمليات الحفظ (محلي + سحابي)
import { storage, KEYS } from './storage.js';
import { pushBlocks, pushUsers } from '../services/firebase.js';

export const state = {
  data: storage.getJSON(KEYS.blocks, []),
  users: storage.getJSON(KEYS.users, []),
  publicData: [], // نسخة العميل العامة (بدون أسعار) — بتتملى من /public
  currentUser: null,
};

// الحفظ يكتب الكاش المحلي فورًا ثم يزامن مع السحابة (firebase.js)
export const saveBlocks = () => pushBlocks();
export const saveUsers = () => pushUsers();

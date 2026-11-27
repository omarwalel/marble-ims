// الحالة المركزية للتطبيق وعمليات الحفظ
import { storage, KEYS } from './storage.js';

export const state = {
  data: storage.getJSON(KEYS.blocks, []),
  users: storage.getJSON(KEYS.users, []),
  currentUser: null,
};

export const saveBlocks = () => storage.setJSON(KEYS.blocks, state.data);
export const saveUsers = () => storage.setJSON(KEYS.users, state.users);

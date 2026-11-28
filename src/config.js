// ثوابت التطبيق: الصلاحيات، الأدوار، حروف الاختصارات، إعدادات المزامنة السحابية
export const PERMS = [
  ['view', 'عرض المخزون'],
  ['addBlock', 'إضافة بلوكات'],
  ['editBlock', 'تعديل البلوكات'],
  ['delBlock', 'حذف البلوكات'],
  ['viewPrice', 'عرض الأسعار'],
  ['addPrice', 'إضافة الأسعار'],
  ['editPrice', 'تعديل الأسعار'],
  ['delPrice', 'حذف الأسعار'],
  ['scan', 'استخدام الماسح'],
  ['importData', 'استيراد البيانات'],
  ['exportData', 'تصدير البيانات'],
  ['manageUsers', 'إدارة المستخدمين'],
  ['viewLog', 'عرض سجل العمليات'],
];

export const ROLE_DEF = {
  admin: {},
  employee: { view: 1, addBlock: 1, editBlock: 1, scan: 1, exportData: 1 },
  price_manager: { view: 1, viewPrice: 1, addPrice: 1, editPrice: 1, scan: 1 },
};

// حالات الطولة/البلوك
export const STATUS = { available: 'متاح', reserved: 'محجوز', sold: 'مباع' };
export const STATUS_KEYS = ['available', 'reserved', 'sold'];

// إعدادات Firebase (Realtime Database) — مفتاح الويب ليس سرًا، حمايته بقواعد القاعدة
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD634U8nRQwGao5azZPBH2LuxWM_Q-XTnY',
  authDomain: 'marble-ims-omar.firebaseapp.com',
  databaseURL: 'https://marble-ims-omar-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'marble-ims-omar',
  storageBucket: 'marble-ims-omar.firebasestorage.app',
  messagingSenderId: '754873569934',
  appId: '1:754873569934:web:2c74e3b22374f0c5fd6fdf',
};

export const AR = {
  'ا': 'A', 'أ': 'A', 'إ': 'A', 'آ': 'A', 'ب': 'B', 'ت': 'T', 'ث': 'S', 'ج': 'G',
  'ح': 'H', 'خ': 'K', 'د': 'D', 'ذ': 'Z', 'ر': 'R', 'ز': 'Z', 'س': 'S', 'ش': 'S',
  'ص': 'S', 'ض': 'D', 'ط': 'T', 'ظ': 'Z', 'ع': 'A', 'غ': 'G', 'ف': 'F', 'ق': 'Q',
  'ك': 'K', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ه': 'H', 'ة': 'H', 'و': 'W', 'ي': 'Y',
  'ى': 'Y', 'ء': 'A', 'ئ': 'Y', 'ؤ': 'W', 'پ': 'P', 'چ': 'C', 'گ': 'G', 'ژ': 'Z',
  'ک': 'K', 'ی': 'Y', 'ڤ': 'V',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

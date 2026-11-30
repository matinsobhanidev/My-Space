// English is the default. Existing translations remain available with ?lang=fa (or ?lang=en).
const qLang = new URLSearchParams(location.search).get('lang');
export const LANG = 'en';
export const DIR = LANG === 'fa' ? 'rtl' : 'ltr';

const D = {
  en: {
    sort_by: 'Sort', sort_tip: 'Sort items by', sort_name: 'Name', sort_modified: 'Date modified', sort_created: 'Date created', sort_size: 'Size', sort_type: 'Type',
    sort_asc: 'Ascending', sort_desc: 'Descending', sort_folders_first: 'Folders first',
    title: 'My Space', sb_toggle: 'Toggle navigation pane (Ctrl+B)', back: 'Back (Alt+←)', fwd: 'Forward (Alt+→)', up: 'Up (Alt+↑)', refresh: 'Refresh (F5)',
    addr_hint: 'Click to type a path', search_ph: 'Search this folder', sidebar_label: 'Navigation pane',
    new_folder: 'New folder', cut: 'Cut', copy: 'Copy', paste: 'Paste', rename: 'Rename', delete: 'Delete', props: 'Properties',
    quick_access: 'Quick access', this_pc: 'This PC', local_disk: 'Local Disk ({n})',
    place_desktop: 'Desktop', place_downloads: 'Downloads', place_documents: 'Documents', place_pictures: 'Pictures', place_music: 'Music', place_videos: 'Videos',
    type_folder: 'Folder', type_image: 'Image', type_video: 'Video', type_audio: 'Music', type_doc: 'Document', type_code: 'Code', type_archive: 'Archive', type_app: 'Application', type_other: 'Other', type_drive: 'Drive',
    items_n: '{n} items', page_prev: 'Previous page', page_next: 'Next page', page_info: '{start}–{end} of {total}', selected_n: '{n} selected', clip_n: '{n} on clipboard ({mode})', mode_cut: 'cut', mode_copy: 'copy',
    drive_meta: 'Drive · {pct}% used · {used} of {total}', free_of: '{free} free of {total}',
    hint_folder: 'Click to enter · Right-click for options · Ctrl+click to select', hint_file: 'Click to open · Right-click for options · Ctrl+click to select',
    m_cut: 'Cut', m_copy: 'Copy', m_rename: 'Rename', m_delete: 'Delete', m_open: 'Open', m_open_tab: 'Open in new tab', m_open_window: 'Open in new window',
    m_runas: 'Run as administrator', m_notepad: 'Edit in Notepad', m_code: 'Open with Code', m_terminal: 'Open in Terminal',
    m_pin: 'Pin to Quick access', m_unpin: 'Unpin from Quick access', m_compress: 'Compress to ZIP file', m_extract: 'Extract all…',
    m_copy_path: 'Copy as path', m_props: 'Properties', m_more: 'Show more options', m_new_folder: 'New folder', m_paste: 'Paste', m_refresh: 'Refresh', m_folder_props: 'Properties of this folder', m_open_explorer: 'Open in Explorer',
    run_title: 'Run application', run_body: '<b>{name}</b><br>This file will be executed. Continue?', run: 'Run', cancel: 'Cancel',
    del_title: 'Delete', del_one: 'Move “<b>{name}</b>” to the Recycle Bin?', del_many: 'Move {n} items to the Recycle Bin?', del: 'Delete', close: 'Close',
    props_title: 'Properties', props_of: '{name} properties', calculating: 'Calculating…',
    f_name: 'Name', f_type: 'Type', f_path: 'Location', f_size: 'Size', f_contains: 'Contains', f_contains_v: '{files} files, {folders} folders', f_partial: ' (partial: the folder is very large)',
    f_created: 'Created', f_modified: 'Modified', f_accessed: 'Accessed', f_used: 'Used', f_free: 'Free', f_capacity: 'Capacity', v_drive: 'Local drive', v_folder: 'Folder', v_file: 'File', v_file_ext: '{ext} file', bytes: 'bytes',
    toast_cut: '{n} item(s) cut', toast_copied: '{n} item(s) copied', toast_pasted: '{n} item(s) pasted', toast_trashed: 'Moved to the Recycle Bin', toast_renamed: 'Renamed',
    toast_pinned: 'Pinned to Quick access', toast_unpinned: 'Unpinned from Quick access', toast_path: 'Path copied', toast_path_fail: 'Could not copy the path',
    toast_compressed: 'Compressed', toast_extracted: 'Extracted', toast_server: 'Could not reach the server', toast_failed: 'The operation failed',
    no_drives: 'No drives found', no_access: 'Cannot open this folder', empty: 'This folder is empty', shown_of: 'Showing {n} of {total} items',
    server_err: 'Could not reach the server. Open the full address printed in the console (including ?t=...)',
    err_bad_path: 'Invalid path', err_not_found: 'Item not found', err_bad_name: 'Invalid name (it can\'t contain \\ / : * ? " < > |)', err_exists: 'An item with that name already exists here',
    err_nothing: 'Nothing to do', err_bad_request: 'Invalid request', err_into_self: 'A folder can\'t be moved into itself', err_unknown: 'Unknown operation',
    err_no_recycle: 'The Recycle Bin is not available on this system', err_win_only: 'This feature is only available on Windows', err_native_failed: 'Could not open the Windows context menu'
  },
  fa: {
    sort_by: 'مرتب‌سازی', sort_tip: 'مرتب‌سازی بر اساس', sort_name: 'نام', sort_modified: 'تاریخ تغییر', sort_created: 'تاریخ ساخت', sort_size: 'اندازه', sort_type: 'نوع',
    sort_asc: 'صعودی', sort_desc: 'نزولی', sort_folders_first: 'پوشه‌ها اول',
    title: 'کاوشگر سیاره‌ای', sb_toggle: 'نوار کناری (Ctrl+B)', back: 'بازگشت (Alt+←)', fwd: 'جلو (Alt+→)', up: 'یک سطح بالاتر (Alt+↑)', refresh: 'بازخوانی (F5)',
    addr_hint: 'برای تایپ مسیر کلیک کن', search_ph: 'جستجو در همین پوشه', sidebar_label: 'نوار کناری',
    new_folder: 'پوشه‌ی جدید', cut: 'برش', copy: 'کپی', paste: 'چسباندن', rename: 'تغییر نام', delete: 'حذف', props: 'ویژگی‌ها',
    quick_access: 'دسترسی سریع', this_pc: 'This PC', local_disk: 'دیسک محلی ({n})',
    place_desktop: 'دسکتاپ', place_downloads: 'دانلودها', place_documents: 'اسناد', place_pictures: 'عکس‌ها', place_music: 'موسیقی', place_videos: 'ویدیوها',
    type_folder: 'پوشه', type_image: 'عکس', type_video: 'ویدیو', type_audio: 'موسیقی', type_doc: 'سند', type_code: 'کد', type_archive: 'فشرده', type_app: 'برنامه', type_other: 'سایر', type_drive: 'درایو',
    items_n: '{n} مورد', page_prev: 'صفحهٔ قبل', page_next: 'صفحهٔ بعد', page_info: '{start}–{end} از {total}', selected_n: '{n} انتخاب‌شده', clip_n: '{n} مورد در کلیپ‌بورد ({mode})', mode_cut: 'برش', mode_copy: 'کپی',
    drive_meta: 'درایو · {pct}٪ پر · {used} از {total}', free_of: '{free} آزاد از {total}',
    hint_folder: 'کلیک برای ورود · کلیک راست برای گزینه‌ها · Ctrl+کلیک برای انتخاب', hint_file: 'کلیک برای باز کردن · کلیک راست برای گزینه‌ها · Ctrl+کلیک برای انتخاب',
    m_cut: 'برش', m_copy: 'کپی', m_rename: 'تغییر نام', m_delete: 'حذف', m_open: 'باز کردن', m_open_tab: 'باز کردن در زبانه‌ی جدید', m_open_window: 'باز کردن در پنجره‌ی جدید',
    m_runas: 'اجرا به‌عنوان مدیر', m_notepad: 'ویرایش در Notepad', m_code: 'باز کردن با Code', m_terminal: 'باز کردن در ترمینال',
    m_pin: 'سنجاق به دسترسی سریع', m_unpin: 'برداشتن از دسترسی سریع', m_compress: 'فشرده‌سازی به ZIP', m_extract: 'استخراج همه…',
    m_copy_path: 'کپی مسیر', m_props: 'ویژگی‌ها', m_more: 'نمایش گزینه‌های بیشتر', m_new_folder: 'پوشه‌ی جدید', m_paste: 'چسباندن', m_refresh: 'بازخوانی', m_folder_props: 'ویژگی‌های این پوشه', m_open_explorer: 'باز کردن در Explorer',
    run_title: 'اجرای برنامه', run_body: '<b>{name}</b><br>این فایل اجرا می‌شود. ادامه می‌دهی؟', run: 'اجرا', cancel: 'انصراف',
    del_title: 'حذف', del_one: '«<b>{name}</b>» به سطل بازیافت منتقل شود؟', del_many: '{n} مورد به سطل بازیافت منتقل شود؟', del: 'حذف', close: 'بستن',
    props_title: 'ویژگی‌ها', props_of: 'ویژگی‌های {name}', calculating: 'در حال محاسبه…',
    f_name: 'نام', f_type: 'نوع', f_path: 'مسیر', f_size: 'اندازه', f_contains: 'محتوا', f_contains_v: '{files} فایل، {folders} پوشه', f_partial: ' (محاسبه ناقص: پوشه خیلی بزرگ است)',
    f_created: 'ایجاد', f_modified: 'تغییر', f_accessed: 'دسترسی', f_used: 'پرشده', f_free: 'آزاد', f_capacity: 'ظرفیت', v_drive: 'درایو محلی', v_folder: 'پوشه', v_file: 'فایل', v_file_ext: 'فایل {ext}', bytes: 'بایت',
    toast_cut: '{n} مورد برش داده شد', toast_copied: '{n} مورد کپی شد', toast_pasted: '{n} مورد چسبانده شد', toast_trashed: 'به سطل بازیافت منتقل شد', toast_renamed: 'نام تغییر کرد',
    toast_pinned: 'به دسترسی سریع سنجاق شد', toast_unpinned: 'از دسترسی سریع برداشته شد', toast_path: 'مسیر کپی شد', toast_path_fail: 'کپی مسیر انجام نشد',
    toast_compressed: 'فشرده شد', toast_extracted: 'استخراج شد', toast_server: 'ارتباط با سرور برقرار نشد', toast_failed: 'عملیات انجام نشد',
    no_drives: 'درایوی پیدا نشد', no_access: 'دسترسی به این پوشه ممکن نیست', empty: 'این پوشه خالیه', shown_of: '{n} مورد از {total} نمایش داده شد',
    server_err: 'ارتباط با سرور برقرار نشد؛ صفحه را با آدرس کامل چاپ‌شده در cmd (همراه ?t=...) باز کن',
    err_bad_path: 'مسیر نامعتبر است', err_not_found: 'مورد پیدا نشد', err_bad_name: 'این نام معتبر نیست (نباید شامل \\ / : * ? " < > | باشد)', err_exists: 'یک مورد با این نام همین‌جا وجود دارد',
    err_nothing: 'کاری برای انجام نبود', err_bad_request: 'درخواست نامعتبر است', err_into_self: 'نمی‌شود یک پوشه را داخل خودش گذاشت', err_unknown: 'عملیات ناشناخته',
    err_no_recycle: 'سطل بازیافت در این سیستم در دسترس نیست', err_win_only: 'این قابلیت فقط در ویندوز کار می‌کند', err_native_failed: 'منوی ویندوز باز نشد'
  }
};
export const tryT = k => D[LANG][k] ?? D.en[k] ?? null;
export function t(k, v) {
  let s = tryT(k) ?? k;
  if (v) for (const a in v) s = s.split('{' + a + '}').join(v[a]);
  return s;
}
export const dateStr = ms => new Date(ms).toLocaleString(LANG === 'fa' ? 'fa-IR' : undefined);
export function applyStatic() {
  document.documentElement.lang = LANG; document.documentElement.dir = DIR; document.title = t('title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of document.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const id of ['ctx', 'modal', 'toast', 'hud', 'card', 'legend']) { const el = document.getElementById(id); if (el) el.dir = DIR; }
}

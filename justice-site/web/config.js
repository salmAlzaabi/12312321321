'use strict';
// إعدادات مشتركة مع موقع الإدارة — كلها تتغير من ملف .env بدون لمس الكود
module.exports = {
    STAFF_ROLE_ID:    process.env.DASH_STAFF_ROLE_ID || '1485566192084058122', // رتبة دخول موقع الإدارة (تظهر رابط "لوحة الإدارة" لو ADMIN_URL موجود)
    EXCLUDED_ROLE_ID: process.env.DASH_EXCLUDED_ROLE_ID || '1394615809480982559', // رتبة تعتبر مسؤول في العدل
    TZ_OFFSET_HOURS:  4,                                  // توقيت الإمارات
    SESSION_DAYS:     7
};

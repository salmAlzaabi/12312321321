'use strict';
const guildBase = require('../../Database/guildBase');
const userBase = require('../../Database/User');
const jcfg = require('./config');
const cfg = require('../config');

// صلاحيات موقع العدل:
//  - موظف: رتبة justice_admin (اللي يعطيها زر الانضمام للعدل) أو رتبة إضافية من DASH_JUSTICE_ROLE_ID
//  - مسؤول: وزير العدل أو رتبة justice_high أو رتبة الإدارة العليا للوحة — يقدر يحذف ويغير الحالات
module.exports = function createAccess(client) {
    const guild = () => client.guilds.cache.get(process.env.GUILD_ID) ||
        (client.guilds.cache.size === 1 ? client.guilds.cache.first() : null);

    async function resolve(userId) {
        const g = guild();
        if (!g) return { ok: false, noGuild: true };
        let m = g.members.cache.get(userId);
        if (!m) m = await g.members.fetch(userId).catch(() => null);
        if (!m) return { ok: false };

        const db = await guildBase.findOne({ guild: g.id }).select('justice_high justice_admin justice_log').lean().catch(() => null);
        const has = (id) => !!id && m.roles.cache.has(id);
        const isAdmin = has(jcfg.MINISTER_ROLE_ID) || has(db?.justice_high) || has(cfg.EXCLUDED_ROLE_ID);
        const isStaff = has(db?.justice_admin) || jcfg.EXTRA_ROLE_IDS.some(has);

        // رتبة الموظف في العدل (من هويته) تظهر على الورقة الرسمية
        let rank = '';
        try {
            const u = await userBase.findOne({ guild: g.id, user: userId }).select('characters.id').lean();
            const c = (u?.characters || []).find(x => x?.id?.justice_data?.rank);
            if (c) rank = [c.id.justice_data.rank, c.id.justice_data.department].filter(Boolean).join(' - ');
        } catch { /* ignore */ }

        return {
            ok: isAdmin || isStaff, isAdmin, isDash: has(cfg.STAFF_ROLE_ID),
            id: m.id, name: m.displayName || m.user?.username || m.id,
            avatar: m.displayAvatarURL({ extension: 'png', size: 128 }),
            rank, logChannel: db?.justice_log || null, guild: g
        };
    }
    return { resolve, guild };
};

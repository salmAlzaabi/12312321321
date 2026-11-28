'use strict';
const userBase = require('../../Database/User');

// المواطن = شخصية معتمدة (id.accepted) في داتابيس البوت. نخزن نسخة مؤقتة 45 ثانية لأن القائمة كبيرة.
let cache = { at: 0, gid: '', list: [] };

const fullName = (id) => [id.first, id.last].filter(Boolean).join(' ').trim();

async function all(gid) {
    if (cache.gid === gid && Date.now() - cache.at < 45000) return cache.list;
    const docs = await userBase.find({ guild: gid }).select('user characters.id').lean();
    const list = [];
    for (const d of docs) {
        (d.characters || []).forEach((c, i) => {
            const id = c?.id;
            if (!id || !id.first || id.accepted === false) return;
            list.push({
                ref: `${d.user}:${i}`, user: d.user, index: i,
                name: fullName(id), number: String(id.number || ''), job: String(id.job || 'citizen'),
                date: id.date || '', place: id.place || '', gender: id.gender || ''
            });
        });
    }
    list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    cache = { at: Date.now(), gid, list };
    return list;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

async function search(gid, q, limit = 15) {
    const list = await all(gid), n = norm(q);
    if (!n) return list.slice(0, limit);
    return list.filter(c => norm(c.name).includes(n) || c.number.includes(n) || c.user.includes(n)).slice(0, limit);
}

async function get(gid, ref) {
    const m = /^(\d{5,25}):(\d{1,2})$/.exec(String(ref || ''));
    if (!m) return null;
    const list = await all(gid);
    return list.find(c => c.ref === ref) || null;
}

const snap = (c) => ({ ref: c.ref, user: c.user, name: c.name, number: c.number, job: c.job });
module.exports = { all, search, get, snap, invalidate: () => { cache.at = 0; } };

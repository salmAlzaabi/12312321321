'use strict';
const express = require('express');
const { EmbedBuilder } = require('discord.js');
const Case = require('../../Database/justiceCase');
const Doc = require('../../Database/justiceDoc');
const Counter = require('../../Database/justiceCounter');
const jcfg = require('./config');
const V = require('./views');
const citizens = require('./citizens');

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const oid = (s) => /^[a-f0-9]{24}$/i.test(String(s));
const esc = (s) => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = function mountJustice(app, { client, auth, access }) {
    const router = express.Router();
    const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
    router.use(express.urlencoded({ extended: false, limit: '100kb' }));

    // ── حماية: جلسة + رتبة العدل (تتأكد كل طلب) + منع الطلبات من مواقع ثانية ──
    router.use(wrap(async (req, res, next) => {
        if (req.method !== 'GET') {
            const o = req.get('origin');
            try { if (o && new URL(o).host !== req.get('host')) return res.status(403).type('text').send('forbidden'); } catch { return res.status(403).end(); }
        }
        const s = auth.readSession(auth.parseCookies(req).ek_session);
        const isApi = req.path.startsWith('/api/');
        if (!s) return isApi ? res.status(401).json({ error: 'unauthorized' }) : res.redirect('/auth/login?next=' + encodeURIComponent('/justice'));
        const user = await access.resolve(s.userId);
        const guild = access.guild();
        if (user.noGuild) return res.status(503).send(V.message({ title: 'غير متاح', text: 'البوت غير متصل بالسيرفر حالياً.', user: { name: '' }, guild }));
        if (!user.ok) return isApi ? res.status(403).json({ error: 'forbidden' }) : res.status(403).send(V.message({ title: 'ما عندك صلاحية', text: 'هذا الموقع خاص بموظفي وزارة العدل.', user: { name: '' }, guild }));
        req.user = user; req.guild = guild; req.gid = guild.id;
        next();
    }));

    const page = (req) => Math.max(1, parseInt(req.query.page, 10) || 1);
    const P = () => jcfg.PAGE_SIZE;
    const ctx = (req) => ({ user: req.user, guild: req.guild });

    const notify = async (req, title, lines) => {
        try {
            if (!req.user.logChannel) return;
            const ch = req.guild.channels.cache.get(req.user.logChannel);
            if (!ch?.send) return;
            await ch.send({ embeds: [new EmbedBuilder().setTitle(title).setDescription(lines.filter(Boolean).join('\n')).setColor(0xd4af37).setTimestamp()] });
        } catch { /* السجل اختياري */ }
    };
    const base = (req) => auth.baseUrl(req);

    // ── الرئيسية ──
    router.get('/', wrap(async (req, res) => {
        const [all, cases, open, docCount, lastCases, lastDocs] = await Promise.all([
            citizens.all(req.gid), Case.countDocuments({ guild: req.gid }),
            Case.countDocuments({ guild: req.gid, status: { $in: ['open', 'review'] } }),
            Doc.countDocuments({ guild: req.gid }),
            Case.find({ guild: req.gid }).sort({ createdAt: -1 }).limit(6).lean(),
            Doc.find({ guild: req.gid }).sort({ createdAt: -1 }).limit(6).lean()
        ]);
        res.send(V.home({ ...ctx(req), stats: { citizens: all.length, cases, open, docs: docCount }, cases: lastCases, docs: lastDocs }));
    }));

    // ── المواطنين ──
    router.get('/api/citizens', wrap(async (req, res) => {
        const list = await citizens.search(req.gid, clip(req.query.q, 60), 15);
        res.json(list.map(c => ({ ref: c.ref, name: c.name, number: c.number, job: c.job })));
    }));

    router.get('/citizens', wrap(async (req, res) => {
        const q = clip(req.query.q, 60), p = page(req);
        const found = await citizens.search(req.gid, q, 100000);
        res.send(V.citizens({ ...ctx(req), q, page: p, total: found.length, rows: found.slice((p - 1) * P(), p * P()), more: found.length > p * P() }));
    }));

    router.get('/citizens/:ref', wrap(async (req, res) => {
        const c = await citizens.get(req.gid, req.params.ref);
        if (!c) return res.status(404).send(V.message({ ...ctx(req), title: '404', text: 'المواطن غير موجود.' }));
        const [cs, ds] = await Promise.all([
            Case.find({ guild: req.gid, $or: [{ 'plaintiffs.ref': c.ref }, { 'defendants.ref': c.ref }] }).sort({ createdAt: -1 }).limit(50).lean(),
            Doc.find({ guild: req.gid, 'target.ref': c.ref }).sort({ createdAt: -1 }).limit(50).lean()
        ]);
        res.send(V.citizenProfile({ ...ctx(req), c, cases: cs, docs: ds }));
    }));

    // ── القضايا ──
    router.get('/cases', wrap(async (req, res) => {
        const q = clip(req.query.q, 60), status = jcfg.CASE_STATUS[req.query.status] ? req.query.status : '', p = page(req);
        const f = { guild: req.gid };
        if (status) f.status = status;
        if (q) f.$or = [{ caseNo: new RegExp(esc(q), 'i') }, { title: new RegExp(esc(q), 'i') }];
        const rows = await Case.find(f).sort({ createdAt: -1 }).skip((p - 1) * P()).limit(P() + 1).lean();
        res.send(V.cases({ ...ctx(req), rows: rows.slice(0, P()), more: rows.length > P(), q, status, page: p }));
    }));

    router.get('/cases/new', (req, res) => res.send(V.caseForm({ ...ctx(req) })));

    const many = async (gid, v) => {
        const refs = [].concat(v || []).slice(0, 10), out = [];
        for (const r of refs) { const c = await citizens.get(gid, r); if (c && !out.some(x => x.ref === c.ref)) out.push(citizens.snap(c)); }
        return out;
    };

    router.post('/cases', wrap(async (req, res) => {
        const b = req.body || {}, title = clip(b.title, 150);
        const plaintiffs = await many(req.gid, b.plaintiffs), defendants = await many(req.gid, b.defendants);
        const plaintiffText = clip(b.plaintiffText, 100);
        if (!title) return res.status(400).send(V.caseForm({ ...ctx(req), error: 'اكتب عنوان القضية', v: b }));
        if (!plaintiffs.length && !plaintiffText) return res.status(400).send(V.caseForm({ ...ctx(req), error: 'اختر رافع القضية أو اكتب الجهة المدعية', v: b }));
        const year = new Date().getUTCFullYear(), n = await Counter.next('C', year);
        const c = await Case.create({
            guild: req.gid, caseNo: `C-${year}-${String(n).padStart(4, '0')}`, title,
            type: jcfg.CASE_TYPES.includes(b.type) ? b.type : 'أخرى',
            plaintiffs, plaintiffText, defendants, description: clip(b.description, 3000),
            createdBy: req.user.id, createdByName: req.user.name,
            timeline: [{ by: req.user.id, byName: req.user.name, kind: 'created', text: 'تم فتح القضية' }]
        });
        notify(req, `⚖️ قضية جديدة ${c.caseNo}`, [`**${c.title}**`, `المدعي: ${plaintiffs.map(p => p.name).join('، ') || plaintiffText}`, `المدعى عليه: ${defendants.map(p => p.name).join('، ') || '—'}`, `بواسطة: ${req.user.name}`, `${base(req)}/justice/cases/${c._id}`]);
        res.redirect(`/justice/cases/${c._id}`);
    }));

    const loadCase = async (req, res) => {
        if (!oid(req.params.id)) { res.status(404).send(V.message({ ...ctx(req), title: '404', text: 'القضية غير موجودة.' })); return null; }
        const c = await Case.findOne({ _id: req.params.id, guild: req.gid });
        if (!c) res.status(404).send(V.message({ ...ctx(req), title: '404', text: 'القضية غير موجودة.' }));
        return c;
    };

    router.get('/cases/:id', wrap(async (req, res) => {
        const c = await loadCase(req, res); if (!c) return;
        const ds = await Doc.find({ guild: req.gid, caseId: String(c._id) }).sort({ createdAt: -1 }).lean();
        res.send(V.caseView({ ...ctx(req), c: c.toObject(), docs: ds }));
    }));

    router.post('/cases/:id/status', wrap(async (req, res) => {
        const c = await loadCase(req, res); if (!c) return;
        const s = jcfg.CASE_STATUS[req.body.status] ? req.body.status : c.status, text = clip(req.body.text, 1000);
        const changed = s !== c.status;
        c.status = s;
        c.timeline.push({ by: req.user.id, byName: req.user.name, kind: 'status', text: `${changed ? `الحالة: ${jcfg.CASE_STATUS[s][0]}` : 'ملاحظة'}${text ? ` — ${text}` : ''}` });
        await c.save();
        if (changed) notify(req, `⚖️ تحديث قضية ${c.caseNo}`, [`الحالة: **${jcfg.CASE_STATUS[s][0]}**`, text, `بواسطة: ${req.user.name}`, `${base(req)}/justice/cases/${c._id}`]);
        res.redirect(`/justice/cases/${c._id}`);
    }));

    router.post('/cases/:id/note', wrap(async (req, res) => {
        const c = await loadCase(req, res); if (!c) return;
        const text = clip(req.body.text, 1000);
        if (text) { c.timeline.push({ by: req.user.id, byName: req.user.name, kind: 'note', text }); await c.save(); }
        res.redirect(`/justice/cases/${c._id}`);
    }));

    router.post('/cases/:id/delete', wrap(async (req, res) => {
        if (!req.user.isAdmin) return res.status(403).send(V.message({ ...ctx(req), title: 'غير مصرح', text: 'الحذف لمسؤولي العدل فقط.' }));
        const c = await loadCase(req, res); if (!c) return;
        await c.deleteOne();
        notify(req, `🗑️ حذف قضية ${c.caseNo}`, [`**${c.title}**`, `بواسطة: ${req.user.name}`]);
        res.redirect('/justice/cases');
    }));

    // ── الأوراق ──
    router.get('/docs', wrap(async (req, res) => {
        const q = clip(req.query.q, 60), p = page(req), f = { guild: req.gid };
        if (q) f.$or = [{ serial: new RegExp(esc(q), 'i') }, { subject: new RegExp(esc(q), 'i') }, { 'target.name': new RegExp(esc(q), 'i') }];
        const rows = await Doc.find(f).sort({ createdAt: -1 }).skip((p - 1) * P()).limit(P() + 1).lean();
        res.send(V.docs({ ...ctx(req), rows: rows.slice(0, P()), more: rows.length > P(), q, page: p }));
    }));

    const casesFor = (gid) => Case.find({ guild: gid }).sort({ createdAt: -1 }).limit(100).select('caseNo title').lean();

    router.get('/docs/new', wrap(async (req, res) => {
        const type = jcfg.DOC_TYPES[req.query.type] ? req.query.type : 'case';
        const init = [];
        let caseId = oid(req.query.case) ? req.query.case : '';
        let ref = req.query.citizen;
        if (caseId && !ref) {
            const c = await Case.findOne({ _id: caseId, guild: req.gid }).select('defendants plaintiffs').lean();
            ref = c?.defendants?.[0]?.ref || c?.plaintiffs?.[0]?.ref;
        }
        if (ref) { const c = await citizens.get(req.gid, ref); if (c) init.push({ ref: c.ref, name: c.name }); }
        res.send(V.docForm({ ...ctx(req), cases: await casesFor(req.gid), init, v: { type, caseId } }));
    }));

    router.post('/docs', wrap(async (req, res) => {
        const b = req.body || {}, t = jcfg.DOC_TYPES[b.type];
        const fail = async (error) => res.status(400).send(V.docForm({ ...ctx(req), cases: await casesFor(req.gid), error, v: b, init: [] }));
        if (!t) return fail('اختر نوع الورقة');
        const subject = clip(b.subject, 150);
        if (!subject) return fail('اكتب موضوع الورقة');
        const tc = b.target ? await citizens.get(req.gid, [].concat(b.target)[0]) : null;
        if (!tc && !t.optionalTarget) return fail('اختر المواطن');
        let kase = null;
        if (oid(b.caseId)) kase = await Case.findOne({ _id: b.caseId, guild: req.gid }).select('caseNo').lean();
        const year = new Date().getUTCFullYear(), n = await Counter.next('D', year);
        const d = await Doc.create({
            guild: req.gid, serial: `D-${year}-${String(n).padStart(4, '0')}`, type: b.type, typeTitle: t.title,
            subject, body: clip(b.body, 3000), extra: clip(b.extra, 300), extraLabel: t.extra,
            target: tc ? citizens.snap(tc) : undefined,
            caseId: kase ? String(kase._id) : undefined, caseNo: kase?.caseNo,
            issuedBy: req.user.id, issuedByName: req.user.name, issuedByRank: req.user.rank
        });
        if (kase) await Case.updateOne({ _id: kase._id }, { $push: { timeline: { by: req.user.id, byName: req.user.name, kind: 'note', text: `صدرت ورقة: ${d.typeTitle} (${d.serial})` } } });
        notify(req, `📄 ورقة صادرة ${d.serial}`, [`**${d.typeTitle}** — ${subject}`, tc ? `المواطن: ${tc.name}` : '', `بواسطة: ${req.user.name}`, `${base(req)}/justice/docs/${d._id}`]);
        res.redirect(`/justice/docs/${d._id}`);
    }));

    router.get('/docs/:id', wrap(async (req, res) => {
        if (!oid(req.params.id)) return res.status(404).send(V.message({ ...ctx(req), title: '404', text: 'الورقة غير موجودة.' }));
        const d = await Doc.findOne({ _id: req.params.id, guild: req.gid }).lean();
        if (!d) return res.status(404).send(V.message({ ...ctx(req), title: '404', text: 'الورقة غير موجودة.' }));
        res.send(V.paper({ doc: d, guild: { name: req.guild.name, icon: req.guild.iconURL({ extension: 'png', size: 128 }) }, user: req.user }));
    }));

    app.use('/justice', router);
};

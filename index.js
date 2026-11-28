'use strict';
// موقع وزارة العدل — مشروع مستقل عن البوت وموقع الإدارة. يشارك نفس الداتابيس ونفس بوت الديسكورد (للتحقق من الرتب فقط).
require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const { Client, GatewayIntentBits } = require('discord.js');

const auth = require('./web/auth');
const V = require('./web/justice/views');
const mountJustice = require('./web/justice');

process.on('unhandledRejection', (e) => console.error('[Justice] unhandledRejection:', e));
process.on('uncaughtException', (e) => console.error('[Justice] uncaughtException:', e));

for (const k of ['MONGODB_URI', 'TOKEN']) {
    if (!process.env[k]) { console.error(`[Justice] المتغير ${k} ناقص في ملف .env`); process.exit(1); }
}

// بوت بأقل صلاحيات: يقرأ السيرفر والأعضاء والرتب فقط (ما يرد على أوامر ولا رسائل)
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });
const access = require('./web/justice/access')(client);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
    res.set({
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'same-origin',
        'Content-Security-Policy': "default-src 'self'; img-src 'self' https://cdn.discordapp.com https://media.discordapp.net data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; frame-ancestors 'none'; form-action 'self'"
    });
    if (!req.path.startsWith('/static')) res.set('Cache-Control', 'no-store');
    next();
});

app.use('/static', express.static(path.join(__dirname, 'web', 'public'), { maxAge: '1h' }));
app.get('/healthz', (req, res) => res.type('text').send('ok'));
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.get('/', (req, res) => res.redirect('/justice'));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const NEXT_OK = /^\/justice(\/[\w-]*)*$/;

// ── تسجيل الدخول (Discord OAuth) ──
app.get('/login', (req, res) => res.send(V.login({ configured: auth.isConfigured(), error: req.query.e ? 'صار خطأ أثناء تسجيل الدخول، حاول مرة ثانية' : '' })));

app.get('/auth/login', auth.rateLimit(30, 60000), (req, res) => {
    if (!auth.isConfigured() || !client.user) return res.redirect('/login');
    const state = crypto.randomBytes(16).toString('hex');
    auth.setCookie(req, res, 'ek_state', state, 600);
    if (typeof req.query.next === 'string' && NEXT_OK.test(req.query.next)) auth.setCookie(req, res, 'ek_next', req.query.next, 600);
    res.redirect(auth.authorizeUrl(req, client, state));
});

app.get('/auth/callback', auth.rateLimit(30, 60000), wrap(async (req, res) => {
    const { code, state } = req.query;
    const saved = auth.parseCookies(req).ek_state;
    auth.clearCookie(req, res, 'ek_state');
    if (typeof code !== 'string' || typeof state !== 'string' || !auth.safeEqual(state, saved)) return res.redirect('/login?e=1');

    let user;
    try {
        const tok = await auth.exchangeCode(req, client, code);
        user = await auth.fetchDiscordUser(tok.access_token);
    } catch (e) {
        console.error('[Justice] OAuth error:', e.message);
        return res.redirect('/login?e=1');
    }

    const acc = await access.resolve(String(user.id));
    if (!acc.ok) return res.status(403).send(V.message({ title: 'ما عندك صلاحية', text: 'هذا الموقع خاص بموظفي وزارة العدل فقط.', user: { name: '' }, guild: null }));
    auth.setCookie(req, res, 'ek_session', auth.signSession(user.id), 7 * 86400);
    const next = auth.parseCookies(req).ek_next;
    auth.clearCookie(req, res, 'ek_next');
    res.redirect(typeof next === 'string' && NEXT_OK.test(next) ? next : '/justice');
}));

app.get('/logout', (req, res) => { auth.clearCookie(req, res, 'ek_session'); res.redirect('/login'); });

// ── الموقع نفسه ──
mountJustice(app, { client, auth, access });

app.use((req, res) => res.status(404).send(V.message({ title: '404', text: 'الصفحة غير موجودة.', user: { name: '' }, guild: null })));
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ error: 'bad request' });
    console.error('[Justice] error:', err);
    if (req.path.includes('/api/')) return res.status(500).json({ error: 'server error' });
    res.status(500).send(V.message({ title: 'خطأ', text: 'صار خطأ غير متوقع، حاول مرة ثانية.', user: { name: '' }, guild: null }));
});

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('[Justice] متصل بالداتابيس');
    const port = Number(process.env.SERVER_PORT || process.env.PORT || 3000);
    app.listen(port, '0.0.0.0', () => {
        const base = (process.env.DASH_URL || '').replace(/\/+$/, '') || `http://IP_الاستضافة:${port}`;
        console.log(`[Justice] يعمل على المنفذ ${port} — الرابط: ${base}`);
        console.log(`[Justice] أضف في Discord Developer Portal > OAuth2 > Redirects:  ${base}/auth/callback`);
        if (!auth.isConfigured()) console.warn('[Justice] تنبيه: CLIENT_SECRET غير موجود فتسجيل الدخول معطل');
    });
    await client.login(process.env.TOKEN);
    console.log('[Justice] بوت الرتب جاهز:', client.user?.tag);
})().catch((e) => { console.error('[Justice] فشل التشغيل:', e); process.exit(1); });

'use strict';
const crypto = require('crypto');
const cfg = require('./config');

const SECRET = process.env.DASH_SESSION_SECRET ||
    crypto.createHash('sha256').update('ek-dashboard:' + (process.env.TOKEN || 'dev')).digest('hex');

const b64 = (s) => Buffer.from(s).toString('base64url');
const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');

function safeEqual(a, b) {
    const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function parseCookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
        const i = part.indexOf('=');
        if (i < 0) continue;
        const k = part.slice(0, i).trim();
        if (!k) continue;
        try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore */ }
    }
    return out;
}

function signSession(userId) {
    const payload = b64(JSON.stringify({ u: String(userId), e: Date.now() + cfg.SESSION_DAYS * 86400000 }));
    return `${payload}.${hmac(payload)}`;
}

function readSession(token) {
    if (!token || typeof token !== 'string') return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig || !safeEqual(sig, hmac(payload))) return null;
    try {
        const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
        if (!d.u || !d.e || d.e < Date.now()) return null;
        return { userId: String(d.u) };
    } catch { return null; }
}

function isSecure(req) {
    return req.secure || String(process.env.DASH_URL || '').startsWith('https://');
}

function setCookie(req, res, name, value, maxAgeSec) {
    let c = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
    if (isSecure(req)) c += '; Secure';
    res.append('Set-Cookie', c);
}
const clearCookie = (req, res, name) => setCookie(req, res, name, '', 0);

function baseUrl(req) {
    if (process.env.DASH_URL) return process.env.DASH_URL.replace(/\/+$/, '');
    return `${req.protocol}://${req.get('host')}`;
}

const redirectUri = (req) => `${baseUrl(req)}/auth/callback`;
const clientId = (client) => process.env.CLIENT_ID || client.user?.id;
const isConfigured = () => !!process.env.CLIENT_SECRET;

function authorizeUrl(req, client, state) {
    const q = new URLSearchParams({
        client_id: clientId(client),
        response_type: 'code',
        redirect_uri: redirectUri(req),
        scope: 'identify',
        state,
        prompt: 'none'
    });
    return `https://discord.com/oauth2/authorize?${q}`;
}

async function exchangeCode(req, client, code) {
    const r = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            client_id: clientId(client),
            client_secret: process.env.CLIENT_SECRET,
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri(req)
        }),
        signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) {
        let detail = '';
        try { detail = JSON.stringify(await r.json()); } catch { /* ignore */ }
        throw new Error(`token exchange failed (${r.status}) ${detail} — redirect_uri المستخدم: ${redirectUri(req)}`);
    }
    return r.json();
}

async function fetchDiscordUser(accessToken) {
    const r = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) throw new Error(`user fetch failed (${r.status})`);
    return r.json();
}

// حد بسيط للطلبات على مسارات تسجيل الدخول
function rateLimit(limit, windowMs) {
    const hits = new Map();
    return (req, res, next) => {
        const now = Date.now(), key = req.ip;
        const e = hits.get(key);
        if (!e || now - e.t > windowMs) hits.set(key, { t: now, n: 1 });
        else if (++e.n > limit) return res.status(429).type('text').send('Too many requests');
        if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > windowMs) hits.delete(k);
        next();
    };
}

module.exports = {
    safeEqual, parseCookies, signSession, readSession, setCookie, clearCookie,
    baseUrl, authorizeUrl, exchangeCode, fetchDiscordUser, isConfigured, rateLimit
};

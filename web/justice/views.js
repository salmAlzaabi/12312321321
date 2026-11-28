
'use strict';
const jcfg = require('./config');
const cfg = require('../config');

const ADMIN_URL = String(process.env.ADMIN_URL || '').replace(/\/+$/, '');
const OFF = cfg.TZ_OFFSET_HOURS * 3600000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('en-US');
const dt = (d) => (d ? new Date(new Date(d).getTime() + OFF).toISOString().replace('T', ' ').slice(0, 16) : '—');
const day = (d) => (d ? new Date(new Date(d).getTime() + OFF).toISOString().slice(0, 10) : '—');
const jobAr = (j) => (!j || j === 'citizen' ? 'مواطن' : j);
const attr = (o) => esc(JSON.stringify(o));

// ── أيقونات (نفس مجموعة لوحة الإدارة) ──
const ICONS = {
    home: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    scroll: '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
    doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    id: '<rect width="18" height="14" x="3" y="5" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M15 9h3"/><path d="M15 13h3"/><path d="M6.5 16c.5-1.2 1.4-2 2.5-2s2 .8 2.5 2"/>',
    crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
};
const ic = (name, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const avatar = (src, name) => src
    ? `<img class="av" src="${esc(src)}" alt="" loading="lazy">`
    : `<span class="av ph">${esc(String(name || '؟').trim().charAt(0))}</span>`;

// حالات القضايا بنفس شارات لوحة الإدارة
const ST_CLASS = { open: 'st gold-st', review: 'st flame', judged: 'st ok', closed: 'st', dismissed: 'st bad' };
const statusBadge = (s) => { const x = jcfg.CASE_STATUS[s] || [s]; return `<span class="${ST_CLASS[s] || 'st'}">${esc(x[0])}</span>`; };
const parties = (arr) => (arr || []).map(p => `<a class="chip plain" href="/justice/citizens/${esc(p.ref)}">${esc(p.name)}</a>`).join(' ') || '<span class="mut">—</span>';

const pageHead = ({ title, sub = '', actions = '' }) => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${actions}</div>`;
const empty = (icon, title) => `<div class="empty">${ic(icon)}<b>${esc(title)}</b></div>`;
const emptyRow = (cols, text) => `<tr><td colspan="${cols}" class="mut">${esc(text)}</td></tr>`;
const kpi = (icon, label, value, href = '') => {
    const inner = `<div class="k-top"><span class="k-ic">${ic(icon)}</span><span class="k-lb">${label}</span></div><div class="k-v">${num(value)}</div>`;
    return href ? `<a class="kpi" href="${href}">${inner}</a>` : `<div class="kpi">${inner}</div>`;
};

const NAV = [
    ['home', '/justice', 'الرئيسية', 'home'],
    ['citizens', '/justice/citizens', 'المواطنين', 'users'],
    ['cases', '/justice/cases', 'القضايا', 'scroll'],
    ['docs', '/justice/docs', 'الأوراق', 'doc'],
    ['issue', '/justice/docs/new', 'إصدار ورقة', 'plus']
];

function layout({ user, active, title, body, guild }) {
    const authed = !!(user && user.ok !== false && user.name !== undefined && user.name !== '');
    const link = ([k, href, label, icon]) => `<a href="${href}" class="nl ${k === active ? 'on' : ''}">${ic(icon)}<span>${label}</span></a>`;
    const icon = guild?.icon;
    const side = authed ? `
<aside class="side noprint" id="side">
  <a class="brand" href="/justice"><span class="logo">${icon ? `<img src="${esc(icon)}" alt="">` : ic('scale')}</span><span class="bt"><b>${esc(jcfg.MINISTRY)}</b><small>${esc(guild?.name || 'منظومة العدل')}</small></span></a>
  <nav>
    ${NAV.map(link).join('')}
    ${user.isDash && ADMIN_URL ? `<a href="${esc(ADMIN_URL)}" class="nl">${ic('crown')}<span>لوحة الإدارة</span></a>` : ''}
  </nav>
  <div class="me-card">${avatar(user.avatar, user.name)}<div><b>${esc(user.name)}</b><small>${user.isAdmin ? 'وزير العدل' : 'موظف العدل'}</small></div><a href="/logout" class="out" title="تسجيل الخروج">${ic('out')}</a></div>
</aside>
<div class="scrim" id="scrim"></div>
<nav class="bnav noprint">${NAV.map(([k, href, label, ico]) => `<a href="${href}" class="${k === active ? 'on' : ''}">${ic(ico)}<span>${label}</span></a>`).join('')}</nav>` : '';
    const top = authed ? `
<header class="topbar noprint">
  <button type="button" class="icon-btn menu-btn" id="menuBtn" aria-label="القائمة">${ic('menu')}</button>
  <form class="searchbtn jsearch" method="get" action="/justice/citizens">${ic('search')}<input type="search" name="q" placeholder="ابحث عن مواطن بالاسم أو رقم الهوية" autocomplete="off"></form>
  <button type="button" class="icon-btn" id="themeBtn" aria-label="تبديل الوضع"><span class="t-dark">${ic('sun')}</span><span class="t-light">${ic('moon')}</span></button>
</header>` : '';
    return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#121214"><title>${esc(title)} | ${esc(jcfg.MINISTRY)}</title>
<link rel="preload" href="/static/fonts/plex-ar-500.woff2" as="font" type="font/woff2" crossorigin>
<script src="/static/theme.js"></script><link rel="stylesheet" href="/static/style.css"><link rel="stylesheet" href="/static/justice.css"></head>
<body class="${authed ? 'app' : 'bare'}"><div class="bg-fx" aria-hidden="true"></div>
${side}
<div class="shell">${top}
<main class="page">${body}</main>
<footer>© ${esc(jcfg.MINISTRY)} | ${new Date().getFullYear()}</footer></div>
<script src="/static/app.js" defer></script><script src="/static/justice.js" defer></script></body></html>`;
}

const pager = (base, page, hasMore) => (page > 1 || hasMore)
    ? `<div class="pager">${page > 1 ? `<a class="btn ghost sm" href="${base}page=${page - 1}">السابق</a>` : ''}<span class="mut">صفحة ${page}</span>${hasMore ? `<a class="btn ghost sm" href="${base}page=${page + 1}">التالي</a>` : ''}</div>` : '';

const tbl = (head, rows, cls = '') => `<div class="tbl-wrap"><table class="tbl${cls ? ' ' + cls : ''}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
const cardH = (icon, title, extra = '') => `<div class="card-h pad"><h2>${ic(icon)}${title}</h2>${extra}</div>`;
const link = (href, text) => `<a class="pri-link" href="${href}">${text}</a>`;

function message(o) {
    return layout({ ...o, active: '', title: o.title, body: `
<section class="login">
<div class="login-card"><div class="login-logo">${o.guild?.icon ? `<img src="${esc(o.guild.icon)}" alt="">` : ic('scale')}</div><h1>${esc(o.title)}</h1><p class="mut">${esc(o.text)}</p><a class="btn ghost" href="/justice">رجوع للرئيسية</a></div></section>` });
}

function home(o) {
    const { stats, cases, docs } = o;
    const caseRows = cases.map(c => `<tr><td class="pri">${link(`/justice/cases/${c._id}`, esc(c.caseNo))}</td><td>${esc(c.title)}</td><td>${statusBadge(c.status)}</td><td class="mut nowrap">${dt(c.createdAt)}</td></tr>`).join('') || emptyRow(4, 'ما فيه قضايا بعد');
    const docRows = docs.map(d => `<tr><td class="pri">${link(`/justice/docs/${d._id}`, esc(d.serial))}</td><td>${esc(d.typeTitle)}</td><td>${esc(d.target?.name || '—')}</td><td class="mut nowrap">${dt(d.createdAt)}</td></tr>`).join('') || emptyRow(4, 'ما فيه أوراق بعد');
    return layout({ ...o, active: 'home', title: 'الرئيسية', body: `
${pageHead({ title: `أهلاً ${esc(o.user.name)}`, sub: esc(jcfg.MINISTRY), actions: `<div class="tools"><a class="btn" href="/justice/docs/new">${ic('plus')}إصدار ورقة</a><a class="btn ghost" href="/justice/cases/new">${ic('scroll')}قضية جديدة</a></div>` })}
<div class="kpis">${kpi('users', 'مواطن', stats.citizens, '/justice/citizens')}${kpi('clock', 'قضية مفتوحة', stats.open, '/justice/cases?status=open')}${kpi('scroll', 'إجمالي القضايا', stats.cases, '/justice/cases')}${kpi('doc', 'ورقة صادرة', stats.docs, '/justice/docs')}</div>
<div class="grid2">
<section class="card flush">${cardH('scroll', 'آخر القضايا', `<a class="btn ghost sm" href="/justice/cases">الكل</a>`)}${tbl(['الرقم', 'العنوان', 'الحالة', 'التاريخ'], caseRows)}</section>
<section class="card flush">${cardH('doc', 'آخر الأوراق', `<a class="btn ghost sm" href="/justice/docs">الكل</a>`)}${tbl(['الرقم', 'النوع', 'المواطن', 'التاريخ'], docRows)}</section>
</div>` });
}

function citizens(o) {
    const rows = o.rows.map(c => `<tr><td class="pri">${link(`/justice/citizens/${esc(c.ref)}`, esc(c.name))}</td><td>${esc(c.number || '—')}</td><td>${esc(jobAr(c.job))}</td><td class="mut">${esc(c.date || '—')}</td><td class="mut"><code>${esc(c.user)}</code></td></tr>`).join('') || emptyRow(5, 'ما لقيت أحد');
    return layout({ ...o, active: 'citizens', title: 'المواطنين', body: `
${pageHead({ title: `المواطنين <small class="mut">(${num(o.total)})</small>` })}
<form class="field-search wide" method="get">${ic('search')}<input type="search" name="q" value="${esc(o.q)}" placeholder="ابحث بالاسم أو رقم الهوية أو آيدي الديسكورد"><button class="btn sm">بحث</button></form>
<section class="card flush">${tbl(['الاسم', 'رقم الهوية', 'المهنة', 'الميلاد', 'الديسكورد'], rows)}
${pager(`/justice/citizens?q=${encodeURIComponent(o.q)}&`, o.page, o.more)}</section>` });
}

function citizenProfile(o) {
    const c = o.c;
    const cr = o.cases.map(x => `<tr><td class="pri">${link(`/justice/cases/${x._id}`, esc(x.caseNo))}</td><td>${esc(x.title)}</td><td>${statusBadge(x.status)}</td></tr>`).join('') || emptyRow(3, 'لا يوجد');
    const dr = o.docs.map(x => `<tr><td class="pri">${link(`/justice/docs/${x._id}`, esc(x.serial))}</td><td>${esc(x.typeTitle)}</td><td class="mut nowrap">${dt(x.createdAt)}</td></tr>`).join('') || emptyRow(3, 'لا يوجد');
    const f = (l, v) => `<div class="mstat"><small>${l}</small><b>${v}</b></div>`;
    return layout({ ...o, active: 'citizens', title: c.name, body: `
${pageHead({ title: esc(c.name), sub: esc(jobAr(c.job)), actions: `<div class="tools"><a class="btn" href="/justice/docs/new?citizen=${esc(c.ref)}">${ic('plus')}إصدار ورقة له</a></div>` })}
<section class="card"><div class="mstats">${f('رقم الهوية', esc(c.number || '—'))}${f('المهنة', esc(jobAr(c.job)))}${f('تاريخ الميلاد', esc(c.date || '—'))}${f('مكان الميلاد', esc(c.place || '—'))}${f('الجنس', esc(c.gender || '—'))}${f('الديسكورد', `<code>${esc(c.user)}</code>`)}</div></section>
<div class="grid2"><section class="card flush">${cardH('scroll', 'القضايا المرتبطة')}${tbl(['الرقم', 'العنوان', 'الحالة'], cr)}</section><section class="card flush">${cardH('doc', 'الأوراق الصادرة')}${tbl(['الرقم', 'النوع', 'التاريخ'], dr)}</section></div>` });
}

function cases(o) {
    const st = ['', ...Object.keys(jcfg.CASE_STATUS)].map(k => `<option value="${k}"${o.status === k ? ' selected' : ''}>${k ? esc(jcfg.CASE_STATUS[k][0]) : 'كل الحالات'}</option>`).join('');
    const rows = o.rows.map(c => `<tr><td class="pri">${link(`/justice/cases/${c._id}`, esc(c.caseNo))}</td><td>${esc(c.title)}</td><td>${esc(c.type)}</td><td>${(c.plaintiffs || []).map(p => esc(p.name)).join('، ') || esc(c.plaintiffText || '—')}</td><td>${(c.defendants || []).map(p => esc(p.name)).join('، ') || '—'}</td><td>${statusBadge(c.status)}</td><td class="mut nowrap">${day(c.createdAt)}</td></tr>`).join('') || emptyRow(7, 'ما فيه قضايا');
    return layout({ ...o, active: 'cases', title: 'القضايا', body: `
${pageHead({ title: 'القضايا', actions: `<div class="tools"><a class="btn" href="/justice/cases/new">${ic('plus')}قضية جديدة</a></div>` })}
<form class="form-row" method="get"><label class="grow field-search">${ic('search')}<input type="search" name="q" value="${esc(o.q)}" placeholder="رقم القضية أو العنوان"></label><select name="status">${st}</select><button class="btn">تصفية</button></form>
<section class="card flush">${tbl(['الرقم', 'العنوان', 'النوع', 'المدعي', 'المدعى عليه', 'الحالة', 'التاريخ'], rows)}
${pager(`/justice/cases?q=${encodeURIComponent(o.q)}&status=${esc(o.status)}&`, o.page, o.more)}</section>` });
}

function caseForm(o) {
    const types = jcfg.CASE_TYPES.map(t => `<option>${esc(t)}</option>`).join('');
    return layout({ ...o, active: 'cases', title: 'قضية جديدة', body: `
${pageHead({ title: 'قضية جديدة' })}${o.error ? `<div class="alert">${esc(o.error)}</div>` : ''}
<form class="card form" method="post" action="/justice/cases">
<label>عنوان القضية<input type="text" name="title" required maxlength="150" value="${esc(o.v?.title)}"></label>
<label>نوع القضية<select name="type">${types}</select></label>
<div class="fld">رافع القضية (اختر من المواطنين)<div class="picker" data-name="plaintiffs" data-multi="1"></div></div>
<label>أو اكتب جهة مدعية<input type="text" name="plaintiffText" maxlength="100" placeholder="مثال: الحق العام / وزارة الداخلية" value="${esc(o.v?.plaintiffText)}"></label>
<div class="fld">المدعى عليه<div class="picker" data-name="defendants" data-multi="1"></div></div>
<label>تفاصيل القضية<textarea name="description" rows="6" maxlength="3000">${esc(o.v?.description)}</textarea></label>
<div class="tools"><button class="btn">حفظ القضية</button><a class="btn ghost" href="/justice/cases">إلغاء</a></div></form>` });
}

function caseView(o) {
    const c = o.c;
    const opts = Object.keys(jcfg.CASE_STATUS).map(k => `<option value="${k}"${c.status === k ? ' selected' : ''}>${esc(jcfg.CASE_STATUS[k][0])}</option>`).join('');
    const tl = (c.timeline || []).slice().reverse().map(t => `<li><b>${esc(t.byName || '')}</b> <span class="mut">${dt(t.at)}</span><p>${esc(t.text)}</p></li>`).join('');
    const f = (l, v) => `<div class="mstat"><small>${l}</small><b>${v}</b></div>`;
    const docRows = o.docs.map(d => `<tr><td class="pri">${link(`/justice/docs/${d._id}`, esc(d.serial))}</td><td>${esc(d.typeTitle)}</td><td>${esc(d.subject)}</td><td class="mut nowrap">${dt(d.createdAt)}</td></tr>`).join('') || emptyRow(4, 'ما فيه أوراق');
    return layout({ ...o, active: 'cases', title: c.caseNo, body: `
${pageHead({ title: `${esc(c.caseNo)} ${statusBadge(c.status)}`, sub: esc(c.title), actions: `<div class="tools"><a class="btn" href="/justice/docs/new?case=${c._id}">${ic('plus')}إصدار ورقة للقضية</a>
${o.user.isAdmin ? `<form method="post" action="/justice/cases/${c._id}/delete" data-confirm="تحذف القضية نهائياً؟"><button class="btn danger">${ic('trash')}حذف</button></form>` : ''}</div>` })}
<section class="card"><div class="mstats">${f('النوع', esc(c.type))}${f('المدعي', `${parties(c.plaintiffs)}${c.plaintiffText ? ' ' + esc(c.plaintiffText) : ''}`)}${f('المدعى عليه', parties(c.defendants))}${f('فتحها', `${esc(c.createdByName || '')} · ${dt(c.createdAt)}`)}</div>
${c.description ? `<p class="jpre">${esc(c.description)}</p>` : ''}</section>
<div class="grid2"><section class="card"><div class="card-h"><h2>${ic('edit')}تحديث الحالة</h2></div><form class="form" method="post" action="/justice/cases/${c._id}/status"><select name="status">${opts}</select><textarea name="text" rows="3" maxlength="1000" placeholder="ملاحظة أو قرار (اختياري)"></textarea><button class="btn">حفظ</button></form>
<div class="card-h jgap"><h2>${ic('plus')}إضافة ملاحظة</h2></div><form class="form" method="post" action="/justice/cases/${c._id}/note"><textarea name="text" rows="3" maxlength="1000" required></textarea><button class="btn ghost">إضافة</button></form></section>
<section class="card"><div class="card-h"><h2>${ic('clock')}السجل</h2></div><ul class="jtl">${tl || '<li class="mut">لا يوجد</li>'}</ul></section></div>
<section class="card flush">${cardH('doc', 'الأوراق المرتبطة')}${tbl(['الرقم', 'النوع', 'الموضوع', 'التاريخ'], docRows)}</section>` });
}

function docs(o) {
    const rows = o.rows.map(d => `<tr><td class="pri">${link(`/justice/docs/${d._id}`, esc(d.serial))}</td><td>${esc(d.typeTitle)}</td><td>${esc(d.subject)}</td><td>${esc(d.target?.name || '—')}</td><td>${esc(d.issuedByName || '')}</td><td class="mut nowrap">${dt(d.createdAt)}</td></tr>`).join('') || emptyRow(6, 'ما فيه أوراق');
    return layout({ ...o, active: 'docs', title: 'الأوراق', body: `
${pageHead({ title: 'الأوراق الصادرة', actions: `<div class="tools"><a class="btn" href="/justice/docs/new">${ic('plus')}إصدار ورقة</a></div>` })}
<form class="field-search wide" method="get">${ic('search')}<input type="search" name="q" value="${esc(o.q)}" placeholder="رقم الورقة أو الموضوع"><button class="btn sm">بحث</button></form>
<section class="card flush">${tbl(['الرقم', 'النوع', 'الموضوع', 'المواطن', 'أصدرها', 'التاريخ'], rows)}
${pager(`/justice/docs?q=${encodeURIComponent(o.q)}&`, o.page, o.more)}</section>` });
}

function docForm(o) {
    const types = Object.entries(jcfg.DOC_TYPES).map(([k, t]) => `<option value="${k}" data-extra="${esc(t.extra)}" data-hint="${esc(t.hint)}" data-opt="${t.optionalTarget ? 1 : 0}"${o.v?.type === k ? ' selected' : ''}>${esc(t.title)}</option>`).join('');
    const cs = (o.cases || []).map(c => `<option value="${c._id}"${String(o.v?.caseId) === String(c._id) ? ' selected' : ''}>${esc(c.caseNo)} — ${esc(c.title)}</option>`).join('');
    return layout({ ...o, active: 'issue', title: 'إصدار ورقة', body: `
${pageHead({ title: 'إصدار ورقة رسمية' })}${o.error ? `<div class="alert">${esc(o.error)}</div>` : ''}
<form class="card form" method="post" action="/justice/docs">
<label>نوع الورقة<select name="type" id="docType">${types}</select></label>
<div class="fld">المواطن<div class="picker" data-name="target" data-init='${attr(o.init || [])}'></div></div>
<label>القضية المرتبطة (اختياري)<select name="caseId"><option value="">— بدون —</option>${cs}</select></label>
<label>الموضوع<input type="text" name="subject" required maxlength="150" value="${esc(o.v?.subject)}" placeholder="عنوان مختصر للورقة"></label>
<label><span id="extraLabel">حقل إضافي</span><input type="text" name="extra" id="extraInput" maxlength="300" value="${esc(o.v?.extra)}"></label>
<label>التفاصيل<textarea name="body" rows="7" maxlength="3000" placeholder="اكتب نص الورقة هنا">${esc(o.v?.body)}</textarea></label>
<div class="tools"><button class="btn">إصدار الورقة</button><a class="btn ghost" href="/justice/docs">إلغاء</a></div></form>` });
}

// الورقة الرسمية القابلة للطباعة — صفحة مستقلة
function paper({ doc, guild, user }) {
    const t = jcfg.DOC_TYPES[doc.type] || jcfg.DOC_TYPES.custom;
    const icon = guild?.icon || '';
    const target = doc.target?.name ? `<div class="box"><div><span>اسم المواطن</span><b>${esc(doc.target.name)}</b></div><div><span>رقم الهوية</span><b>${esc(doc.target.number || '—')}</b></div><div><span>المهنة</span><b>${esc(jobAr(doc.target.job))}</b></div></div>` : '';
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(doc.serial)} — ${esc(doc.typeTitle)}</title><script src="/static/theme.js"></script><link rel="stylesheet" href="/static/style.css"><link rel="stylesheet" href="/static/justice.css"></head><body class="paperbody">
<div class="noprint bar2"><a class="btn ghost" href="/justice/docs">رجوع</a><button class="btn" data-print>${ic('print')}طباعة / حفظ PDF</button></div>
<article class="paper">
<header><div class="seal-wrap">${seal(doc.serial)}</div>
<div class="mn"><h1>${esc(jcfg.MINISTRY)}</h1><p>${esc(guild?.name || '')}</p></div>
<div class="lg">${icon ? `<img src="${esc(icon)}" alt="">` : `<span class="logo big">${ic('scale')}</span>`}</div></header>
<div class="meta"><span>الرقم: <b>${esc(doc.serial)}</b></span><span>التاريخ: <b>${day(doc.createdAt)}</b></span>${doc.caseNo ? `<span>القضية: <b>${esc(doc.caseNo)}</b></span>` : ''}</div>
<h2 class="ptitle">${esc(doc.typeTitle)}</h2>
${target}
<p class="subj"><span>الموضوع:</span> ${esc(doc.subject)}</p>
${t.intro ? `<p class="intro">${esc(t.intro)}</p>` : ''}
${doc.extra ? `<p class="extra"><b>${esc(doc.extraLabel || '')}:</b> ${esc(doc.extra)}</p>` : ''}
${doc.body ? `<div class="pbody">${esc(doc.body)}</div>` : ''}
<div class="pfoot"><div class="sign"><span>صدرت عن</span><b>${esc(doc.issuedByName || '')}</b>${doc.issuedByRank ? `<small>${esc(doc.issuedByRank)}</small>` : ''}<i></i><small>التوقيع</small></div>
<div class="sealbig">${seal(doc.serial)}</div></div>
<p class="fine">وثيقة صادرة إلكترونياً من منظومة ${esc(jcfg.MINISTRY)} · ${esc(doc.serial)}</p>
</article><script src="/static/justice.js" defer></script></body></html>`;
}

function seal(serial) {
    return `<svg class="seal" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="sT" d="M 28,100 a 72,72 0 1,1 144,0"/><path id="sB" d="M 20,100 a 80,80 0 0,0 160,0"/></defs>
<circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="100" cy="100" r="64" fill="none" stroke="currentColor" stroke-width="2"/>
<text font-size="19" font-weight="700" fill="currentColor"><textPath href="#sT" startOffset="50%" text-anchor="middle">${esc(jcfg.MINISTRY)}</textPath></text>
<text font-size="13" fill="currentColor"><textPath href="#sB" startOffset="50%" text-anchor="middle">ختم رسمي · ${esc(serial || '')}</textPath></text>
<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M100 68v62"/><path d="M78 130h44"/><path d="M72 82h56"/><path d="M72 82l-10 22h20z"/><path d="M128 82l-10 22h20z"/></g></svg>`;
}

function login({ configured, error }) {
    return layout({ user: null, active: '', title: 'تسجيل الدخول', body: `
<section class="login">
  <div class="login-card">
    <div class="login-logo">${ic('scale')}</div>
    <h1>${esc(jcfg.MINISTRY)}</h1>
    <p class="login-sub">منظومة العدل</p>
    <p class="mut">هذا الموقع خاص بموظفي الوزارة فقط. سجّل دخولك بحساب ديسكورد للمتابعة.</p>
    ${error ? `<div class="alert">${esc(error)}</div>` : ''}
    ${configured ? `<a class="btn big-btn" href="/auth/login">تسجيل الدخول عبر Discord</a>` : `<div class="alert">الموقع غير مفعّل: ضيف <code>CLIENT_SECRET</code> في ملف .env.</div>`}
  </div>
</section>` });
}

module.exports = { layout, login, message, home, citizens, citizenProfile, cases, caseForm, caseView, docs, docForm, paper, esc };

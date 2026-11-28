(function () {
    const $ = (id) => document.getElementById(id);
    const qa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const fmt = (n) => Number(n || 0).toLocaleString('en-US');
    const redraw = [];
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const request = (url, method, body) => fetch(url, {
        method, credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
    }).then((r) => r.json().catch(() => ({})).then((d) => ({ ok: r.ok, d })));
    const post = (url, body) => request(url, 'POST', body);
    const del = (url) => request(url, 'DELETE');

    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };

    const toastBox = el('div', 'toasts');
    document.body.appendChild(toastBox);
    const toast = (text, kind) => {
        const t = el('div', 'toast ' + (kind || 'ok'));
        t.appendChild(el('span', '', text));
        toastBox.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.3s'; setTimeout(() => t.remove(), 300); }, 3200);
    };

    const confirmBox = (text, danger) => new Promise((resolve) => {
        const wrap = el('div', 'modal'), box = el('div', 'modal-box'), row = el('div', 'row-gap');
        const done = (v) => { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
        const onKey = (e) => { if (e.key === 'Escape') done(false); };
        const ok = el('button', 'btn sm' + (danger ? ' danger' : ''), 'تأكيد'), no = el('button', 'btn ghost sm', 'إلغاء');
        ok.type = no.type = 'button';
        ok.addEventListener('click', () => done(true));
        no.addEventListener('click', () => done(false));
        wrap.addEventListener('click', (e) => { if (e.target === wrap) done(false); });
        document.addEventListener('keydown', onKey);
        row.appendChild(no); row.appendChild(ok);
        box.appendChild(el('p', '', text)); box.appendChild(row);
        wrap.appendChild(box); document.body.appendChild(wrap);
        ok.focus();
    });

    const reloadSoon = () => setTimeout(() => location.reload(), 450);
    const busy = (btn, on) => { if (btn) btn.disabled = !!on; };

    const animateTo = (node, to) => { node.textContent = fmt(to); };

    const themeBtn = $('themeBtn');
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (e) {}
            redraw.forEach((f) => f());
        });
    }

    const side = $('side'), scrim = $('scrim'), menuBtn = $('menuBtn');
    const closeMenu = () => { if (side) side.classList.remove('open'); if (scrim) scrim.classList.remove('show'); };
    if (menuBtn && side) {
        menuBtn.addEventListener('click', () => { side.classList.toggle('open'); scrim.classList.toggle('show'); });
        scrim.addEventListener('click', closeMenu);
        qa('.nl', side).forEach((a) => a.addEventListener('click', closeMenu));
    }

    qa('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

    const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

    const palBtn = $('palBtn');
    if (palBtn) {
        let box = null, input, list, items = [], idx = 0, staff = null;
        const sup = palBtn.dataset.sup === '1';
        let pages = [];
        try { pages = JSON.parse(palBtn.dataset.pages || '[]').map((p) => ({ kind: 'page', name: p.name, sec: p.sec, href: p.href })); } catch (e) {}
        const cmds = [
            { kind: 'page', cmd: true, name: 'تصدير الترتيب (Excel)', href: '/export/leaderboard.xlsx' },
            { kind: 'page', cmd: true, name: 'تصدير جدول المناوبات (Excel)', href: '/export/shifts.xlsx' },
            { kind: 'act', cmd: true, name: 'تبديل الوضع الفاتح/الداكن', run: () => { const b = $('themeBtn'); if (b) b.click(); } },
            { kind: 'act', cmd: true, name: 'طباعة الصفحة / حفظ PDF', run: () => window.print() }
        ].concat(sup ? [
            { kind: 'page', cmd: true, name: 'إرسال التقرير الأسبوعي', href: '/reports' },
            { kind: 'page', cmd: true, name: 'تصدير تقرير الإداريين (Excel)', href: '/export/supervisors.xlsx' },
            { kind: 'page', cmd: true, name: 'تصدير الإجازات (Excel)', href: '/export/leaves.xlsx' },
            { kind: 'page', cmd: true, name: 'تصدير سجل العمليات (Excel)', href: '/export/audit.xlsx' }
        ] : []);
        const RK = 'ek_recent';
        const recents = () => { try { return JSON.parse(localStorage.getItem(RK) || '[]'); } catch (e) { return []; } };
        const remember = (p) => { try { localStorage.setItem(RK, JSON.stringify([{ id: p.id, name: p.name, avatar: p.avatar || '', rank: p.rank || '' }].concat(recents().filter((x) => x.id !== p.id)).slice(0, 5))); } catch (e) {} };
        const go = (it) => {
            if (it.kind === 'act') { close(); it.run(); return; }
            if (it.kind === 'person') remember(it);
            location.href = it.kind === 'page' ? it.href : '/profile/' + it.id;
        };
        const render = () => {
            const raw = input.value.trim(), q = norm(raw);
            const people = (staff || []).filter((s) => !q || norm(s.name).includes(q) || s.id === raw).slice(0, 30).map((s) => Object.assign({ kind: 'person' }, s));
            const pgs = pages.filter((p) => !q || norm(p.name).includes(q) || norm(p.sec).includes(q));
            const cm = q ? cmds.filter((c) => norm(c.name).includes(q)) : cmds.slice(0, 4);
            const rec = q ? [] : recents().map((s) => Object.assign({ kind: 'person' }, s));
            const byId = /^\d{5,25}$/.test(raw) && !people.some((p) => p.id === raw) ? [{ kind: 'person', id: raw, name: 'فتح الملف بالآيدي ' + raw, rank: '' }] : [];
            const groups = [['آخر ما فتحت', rec], ['الصفحات', pgs], ['الأوامر', cm], ['الإداريين', byId.concat(people.filter((p) => !rec.some((r) => r.id === p.id)))]];
            items = []; idx = 0; list.textContent = '';
            const row = (it) => {
                const i = items.length; items.push(it);
                const r = el('div', 'pal-i' + (i === idx ? ' on' : ''));
                if (it.kind === 'person') {
                    if (it.avatar) { const im = el('img', 'av'); im.src = it.avatar; im.alt = ''; r.appendChild(im); }
                    const t = el('span'); t.appendChild(el('b', '', it.name)); t.appendChild(el('small', '', (it.rank || '') + (it.high ? ' — الإدارة العليا' : '')));
                    r.appendChild(t);
                } else {
                    r.appendChild(el('span', '', it.name));
                    if (it.sec) r.appendChild(el('small', 'mut', it.sec));
                }
                r.addEventListener('click', () => go(it));
                r.addEventListener('mousemove', () => { idx = i; mark(); });
                return r;
            };
            groups.forEach(([title, arr]) => { if (!arr.length) return; list.appendChild(el('div', 'pal-sec', title)); arr.forEach((it) => list.appendChild(row(it))); });
            if (!items.length) list.appendChild(el('div', 'pal-sec', 'ما في نتائج'));
        };
        const mark = () => qa('.pal-i', list).forEach((n, i) => n.classList.toggle('on', i === idx));
        const close = () => { if (box) box.hidden = true; };
        const open = () => {
            if (!box) {
                box = el('div', 'pal'); const inner = el('div', 'pal-box'), top = el('div', 'pal-in');
                input = el('input'); input.type = 'search'; input.placeholder = 'ابحث عن إداري أو صفحة أو أمر... (أو الصق آيدي)';
                top.appendChild(input); list = el('div', 'pal-list');
                inner.appendChild(top); inner.appendChild(list); box.appendChild(inner); document.body.appendChild(box);
                box.addEventListener('click', (e) => { if (e.target === box) close(); });
                input.addEventListener('input', render);
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); mark(); e.preventDefault(); scrollTo(); }
                    else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); mark(); e.preventDefault(); scrollTo(); }
                    else if (e.key === 'Enter') { if (items[idx]) go(items[idx]); }
                });
            }
            box.hidden = false; input.value = ''; render(); input.focus();
            if (!staff) fetch('/api/staff', { credentials: 'same-origin' }).then((r) => r.json()).then((d) => { staff = d; if (!box.hidden) render(); }).catch(() => {});
        };
        const scrollTo = () => { const n = qa('.pal-i', list)[idx]; if (n) n.scrollIntoView({ block: 'nearest' }); };
        palBtn.addEventListener('click', open);
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box && !box.hidden ? close() : open(); }
            else if (e.key === 'Escape') close();
        });
    }

    // ── قائمة الإجراءات ──
    qa('[data-menu]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const wrap = b.parentElement, was = wrap.classList.contains('open');
        qa('.act.open').forEach((x) => x.classList.remove('open'));
        if (!was) wrap.classList.add('open');
    }));
    document.addEventListener('click', () => qa('.act.open').forEach((x) => x.classList.remove('open')));

    if (window.Chart) {
        Chart.defaults.font.family = 'Plex, Tahoma, sans-serif';
        const theme = () => {
            Chart.defaults.color = css('--chart-tick');
            Chart.defaults.plugins.tooltip.backgroundColor = css('--card2');
            Chart.defaults.plugins.tooltip.titleColor = css('--chart-txt');
            Chart.defaults.plugins.tooltip.bodyColor = css('--chart-txt');
            Chart.defaults.plugins.tooltip.borderColor = css('--line2');
            Chart.defaults.plugins.tooltip.borderWidth = 1;
            Chart.defaults.plugins.tooltip.padding = 12;
            Chart.defaults.plugins.tooltip.cornerRadius = 10;
            Chart.defaults.plugins.tooltip.rtl = true;
            Chart.defaults.plugins.tooltip.textDirection = 'rtl';
        };
        const axes = () => ({ grid: { color: css('--chart-grid') }, ticks: { color: css('--chart-tick') }, border: { display: false } });
        const canvas = $('chart');
        if (canvas) {
            let chart = null, last = null, range = '7d';
            const box = canvas.parentElement, tabs = qa('#rangeTabs [data-range]'), prevBox = $('prevToggle');
            const setStat = (id, v) => { const n = $(id); if (n) animateTo(n, v); };
            const NAMES = { points: 'النقاط', actions: 'عدد الأنشطة', tickets: 'التذاكر', games: 'القيم', hours: 'ساعات الرقابة', reports: 'الشكاوى', ids: 'الهويات' };
            let metric = 'points', kind = 'bar';
            const draw = () => {
                if (!last) return;
                theme();
                if (chart) chart.destroy();
                const a = axes(), d = last, isBar = kind === 'bar';
                const mk = (label, data, color, dashed) => ({
                    type: kind, label, data, borderColor: color, backgroundColor: color,
                    borderRadius: 4, borderSkipped: false, maxBarThickness: 32, tension: .3, fill: false,
                    pointRadius: isBar ? 0 : 2.5, pointHoverRadius: 4, borderWidth: isBar ? 0 : 2, borderDash: dashed ? [5, 4] : undefined
                });
                const sets = [mk(NAMES[metric], d[metric] || [], isBar ? css('--chart-bar') : css('--chart-line'))];
                if (d.prev) sets.push(mk(NAMES[metric] + ' (الفترة السابقة)', d.prev[metric] || [], css('--chart-prev'), true));
                chart = new Chart(canvas, {
                    data: { labels: d.labels, datasets: sets },
                    options: {
                        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                        plugins: { legend: { display: sets.length > 1, labels: { color: css('--chart-txt'), usePointStyle: true, boxWidth: 8, padding: 18 } } },
                        scales: {
                            x: { grid: { display: false }, ticks: a.ticks, border: a.border },
                            y: { beginAtZero: true, grid: a.grid, ticks: Object.assign({ precision: 0 }, a.ticks), border: a.border }
                        }
                    }
                });
            };
            const bindSwitch = (id, attr, set) => qa('#' + id + ' [data-' + attr + ']').forEach((t) => t.addEventListener('click', () => {
                qa('#' + id + ' [data-' + attr + ']').forEach((x) => x.classList.remove('on'));
                t.classList.add('on'); set(t.dataset[attr]); draw();
            }));
            bindSwitch('metricTabs', 'metric', (v) => { metric = v; });
            bindSwitch('kindTabs', 'kind', (v) => { kind = v; });
            redraw.push(draw);
            const load = () => {
                box.classList.add('loading');
                const url = canvas.dataset.url + (canvas.dataset.url.indexOf('?') < 0 ? '?' : '&') + 'range=' + range + (prevBox && prevBox.checked ? '&prev=1' : '');
                fetch(url, { credentials: 'same-origin' })
                    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
                    .then((d) => {
                        last = d; box.classList.remove('loading'); draw();
                        setStat('sPoints', d.summary.points); setStat('sTickets', d.summary.tickets);
                        setStat('sGames', d.summary.games); setStat('sHours', d.summary.hours);
                    })
                    .catch(() => { box.classList.remove('loading'); toast('تعذر تحميل الرسم البياني', 'err'); });
            };
            tabs.forEach((t) => t.addEventListener('click', () => {
                tabs.forEach((x) => x.classList.remove('on'));
                t.classList.add('on'); range = t.dataset.range; load();
            }));
            if (prevBox) prevBox.addEventListener('change', load);
            load();
        }

        const donut = $('donut');
        if (donut) {
            let data = { labels: [], values: [] };
            try { data = JSON.parse(donut.dataset.json); } catch (e) {}
            const colors = ['#00ffff', '#ff9900', '#34c759', '#5865f2', '#ed4245', '#ffd700', '#8e8e93', '#660000'];
            if (!data.values.length) donut.parentElement.style.display = 'none';
            else {
                let dc = null;
                const drawDonut = () => {
                    theme();
                    if (dc) dc.destroy();
                    dc = new Chart(donut, {
                        type: 'doughnut',
                        data: { labels: data.labels, datasets: [{ data: data.values, backgroundColor: colors, borderColor: css('--card'), borderWidth: 2, hoverOffset: 4 }] },
                        options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false } } }
                    });
                };
                redraw.push(drawDonut); drawDonut();
                qa('.donut-row .tbl td:first-child').forEach((td) => {
                    const i = data.labels.indexOf(td.textContent.trim());
                    if (i < 0) return;
                    const dot = el('i', 'lg'); dot.style.cssText = 'display:inline-block;width:9px;height:9px;border-radius:50%;margin-inline-end:9px;background:' + colors[i % colors.length];
                    td.insertBefore(dot, td.firstChild);
                });
            }
        }

        const cmpBtn = $('cmpGo');
        if (cmpBtn) {
            let cChart = null, cLast = null, cRange = '7d';
            const COLORS = ['#00ffff', '#ff9900', '#34c759', '#5865f2', '#ed4245'];
            const picks = qa('#cmp .picks input'), count = $('cmpCount');
            const chosen = () => picks.filter((c) => c.checked);
            const sync = () => {
                const n = chosen().length;
                count.textContent = n + ' / 5';
                picks.forEach((c) => { if (!c.checked) c.disabled = n >= 5; });
            };
            picks.forEach((c) => c.addEventListener('change', sync));
            const cs = $('cmpSearch');
            if (cs) cs.addEventListener('input', () => {
                const q = norm(cs.value.trim());
                qa('#cmp .pickl').forEach((l) => { l.hidden = !!q && !norm(l.textContent).includes(q); });
            });
            const cDraw = () => {
                if (!cLast) return;
                theme();
                if (cChart) cChart.destroy();
                const a = axes();
                cChart = new Chart($('cmpChart'), {
                    type: 'line',
                    data: { labels: cLast.labels, datasets: cLast.users.map((u, i) => ({ label: u.name, data: u.points, borderColor: COLORS[i % 5], backgroundColor: COLORS[i % 5], tension: .35, pointRadius: 3, borderWidth: 2.5 })) },
                    options: {
                        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                        plugins: { legend: { labels: { color: css('--chart-txt'), usePointStyle: true, boxWidth: 8, padding: 18 } } },
                        scales: { x: { grid: { display: false }, ticks: a.ticks, border: a.border }, y: { grid: a.grid, ticks: a.ticks, border: a.border } }
                    }
                });
            };
            redraw.push(cDraw);
            const run = () => {
                const ids = chosen().map((c) => c.value);
                if (!ids.length) { toast('اختر إداري واحد على الأقل', 'err'); return; }
                busy(cmpBtn, true);
                fetch('/api/compare?range=' + cRange + '&ids=' + ids.join(','), { credentials: 'same-origin' })
                    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
                    .then((d) => {
                        cLast = d; cDraw();
                        const tb = document.querySelector('#cmpTbl tbody'); tb.textContent = '';
                        d.users.forEach((u) => {
                            const tr = document.createElement('tr');
                            [u.name, u.summary.points, u.summary.tickets, u.summary.games, u.summary.hours, u.summary.actions].forEach((v, i) => {
                                const td = document.createElement('td'); td.textContent = typeof v === 'number' ? fmt(v) : v;
                                if (i === 0) td.style.fontWeight = '600'; tr.appendChild(td);
                            });
                            tb.appendChild(tr);
                        });
                        $('cmpTbl').hidden = false;
                    })
                    .catch(() => toast('تعذر التحميل', 'err'))
                    .finally(() => busy(cmpBtn, false));
            };
            cmpBtn.addEventListener('click', run);
            qa('#cmpRange [data-range]').forEach((t) => t.addEventListener('click', () => {
                qa('#cmpRange [data-range]').forEach((x) => x.classList.remove('on'));
                t.classList.add('on'); cRange = t.dataset.range;
                if (cLast) run();
            }));
        }
    }

    const ladder = document.querySelector('#ladder .cur');
    if (ladder) setTimeout(() => ladder.scrollIntoView({ inline: 'center', block: 'nearest' }), 80);

    const bindFilter = (tableSel, searchId, filterId, countId) => {
        const search = $(searchId), filter = filterId ? $(filterId) : null;
        let f = 'all';
        const run = () => {
            const q = norm(search ? search.value.trim() : ''); let n = 0;
            qa(tableSel + ' tbody tr[data-name]').forEach((tr) => {
                const show = (!q || norm(tr.dataset.name).includes(q)) && (f === 'all' || tr.dataset.status === f);
                tr.hidden = !show; if (show) n++;
            });
            const c = countId && $(countId); if (c) c.textContent = n;
        };
        if (search) search.addEventListener('input', run);
        if (filter) qa('[data-f]', filter).forEach((t) => t.addEventListener('click', () => {
            qa('[data-f]', filter).forEach((x) => x.classList.remove('on'));
            t.classList.add('on'); f = t.dataset.f; run();
        }));
    };
    bindFilter('#boardTbl', 'boardSearch', 'boardFilter', 'boardCount');
    bindFilter('#supTbl', 'supSearch', null, null);

    const liveRoot = $('liveRoot');
    if (liveRoot) {
        const search = $('onlineSearch'), filter = $('onlineFilter');
        let f = 'all';
        const run = () => {
            const q = norm(search.value.trim());
            qa('.mcard', liveRoot).forEach((c) => {
                const isOn = c.dataset.status !== 'offline';
                c.hidden = (q && !norm(c.dataset.name).includes(q)) || (f === 'online' && !isOn) || (f === 'offline' && isOn);
            });
        };
        search.addEventListener('input', run);
        qa('[data-f]', filter).forEach((t) => t.addEventListener('click', () => {
            qa('[data-f]', filter).forEach((x) => x.classList.remove('on'));
            t.classList.add('on'); f = t.dataset.f; run();
        }));
        setInterval(() => {
            if (document.hidden) return;
            fetch(liveRoot.dataset.url, { credentials: 'same-origin' })
                .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
                .then((html) => { liveRoot.innerHTML = html; run(); })
                .catch(() => {});
        }, 30000);
    }

    qa('table.sortable').forEach((table) => {
        const heads = qa('th', table);
        heads.forEach((th, i) => {
            let asc = false;
            th.addEventListener('click', () => {
                asc = !asc;
                heads.forEach((h) => h.classList.remove('asc', 'desc'));
                th.classList.add(asc ? 'asc' : 'desc');
                const body = table.tBodies[0], rows = Array.from(body.rows).filter((r) => r.cells.length > 1);
                const numeric = th.hasAttribute('data-num');
                rows.sort((a, b) => {
                    const x = a.cells[i], y = b.cells[i];
                    if (numeric || x.dataset.v !== undefined) return (Number(x.dataset.v || 0) - Number(y.dataset.v || 0)) * (asc ? 1 : -1);
                    return x.textContent.trim().localeCompare(y.textContent.trim(), 'ar') * (asc ? 1 : -1);
                });
                rows.forEach((r) => body.appendChild(r));
            });
        });
    });

    const saveWith = (btn, promise, okText) => {
        busy(btn, true);
        promise.then((r) => {
            if (r.ok) { toast(okText); reloadSoon(); } else { toast(r.d.error || 'تعذر الحفظ', 'err'); busy(btn, false); }
        }).catch(() => { toast('تعذر الحفظ', 'err'); busy(btn, false); });
    };
    const bindDelete = (attr, url, text, okText) => qa('[' + attr + ']').forEach((b) => b.addEventListener('click', async () => {
        const key = b.getAttribute(attr);
        if (!(await confirmBox(text, true))) return;
        del(url + encodeURIComponent(key)).then((r) => { if (!r.ok || r.d.ok === false) return toast(r.d.error || 'تعذر الحذف', 'err'); toast(okText); reloadSoon(); }).catch(() => toast('تعذر الحذف', 'err'));
    }));

    const ntSave = $('ntSave');
    if (ntSave) ntSave.addEventListener('click', () => saveWith(ntSave, post('/api/notes', { user: $('notes').dataset.user, type: $('ntType').value, text: $('ntText').value }), 'تمت إضافة الملاحظة'));
    bindDelete('data-del-note', '/api/notes/', 'حذف هذي الملاحظة؟', 'تم الحذف');

    const goalSave = $('goalSave');
    if (goalSave) goalSave.addEventListener('click', () => {
        const body = {};
        qa('[data-goal]').forEach((i) => { body[i.dataset.goal] = Number(i.value) || 0; });
        saveWith(goalSave, post('/api/goals', body), 'تم حفظ الأهداف');
    });

    const reportBtn = $('reportSend');
    if (reportBtn) reportBtn.addEventListener('click', async () => {
        if (!(await confirmBox('إرسال التقرير الأسبوعي الآن إلى روم التقارير؟'))) return;
        busy(reportBtn, true);
        post('/api/report/send', {})
            .then((r) => toast(r.ok ? 'تم إرسال التقرير' : (r.d.error || 'تعذر الإرسال'), r.ok ? 'ok' : 'err'))
            .catch(() => toast('تعذر الإرسال', 'err'))
            .finally(() => busy(reportBtn, false));
    });

    const stSave = $('stSave');
    if (stSave) stSave.addEventListener('click', () => saveWith(stSave, post('/api/settings', {
        inactiveHours: $('stInactive').value, leaveRoleId: $('stLeaveRole').value, reportDay: $('stDay').value, reportHour: $('stHour').value
    }), 'تم حفظ الإعدادات'));

    if (document.body.classList.contains('auto-refresh')) setInterval(() => { if (!document.hidden) location.reload(); }, 15000);

    const builder = $('builder');
    if (builder) {
        const staff = JSON.parse(builder.dataset.staff || '[]');
        const rowsBox = $('shRows'), saveBtn = $('shSave');
        const hh = (h) => (h < 10 ? '0' : '') + h + ':00';
        const addRow = (from, to, user) => {
            const div = el('div', 'slot'); div.dataset.from = from; div.dataset.to = to;
            const sel = document.createElement('select');
            const o0 = el('option', '', 'اختر الإداري'); o0.value = ''; sel.appendChild(o0);
            staff.forEach((s) => {
                const o = el('option', '', s.name + (s.leave ? ' (في إجازة)' : '')); o.value = s.id;
                if (s.id === user) o.selected = true; sel.appendChild(o);
            });
            div.appendChild(el('b', 'rng', hh(from) + ' – ' + hh(to))); div.appendChild(sel); rowsBox.appendChild(div);
        };
        const reveal = () => { saveBtn.hidden = !rowsBox.children.length; };
        $('shGen').addEventListener('click', () => {
            const f = Number($('shFrom').value), t = Number($('shTo').value), step = Number($('shStep').value);
            rowsBox.textContent = '';
            if (t <= f) { toast('الساعة الأخيرة لازم تكون بعد الأولى', 'err'); reveal(); return; }
            for (let h = f; h < t; h += step) addRow(h, Math.min(h + step, t), '');
            reveal();
        });
        const addDays = (ymd, n) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
        saveBtn.addEventListener('click', async () => {
            const slots = []; let bad = false;
            Array.from(rowsBox.children).forEach((r) => {
                const u = r.querySelector('select').value;
                if (!u) bad = true;
                slots.push({ from: Number(r.dataset.from), to: Number(r.dataset.to), user: u });
            });
            if (bad) { toast('اختر إداري لكل فترة', 'err'); return; }
            const repeat = Math.max(1, Math.min(14, Number($('shRepeat').value) || 1)), start = $('shDate').value;
            busy(saveBtn, true);
            for (let i = 0; i < repeat; i++) {
                const r = await post('/api/shifts', { date: addDays(start, i), slots }).catch(() => ({ ok: false, d: {} }));
                if (!r.ok) { toast(r.d.error || 'تعذر الحفظ', 'err'); busy(saveBtn, false); return; }
            }
            toast(repeat > 1 ? 'تم حفظ ' + repeat + ' أيام' : 'تم حفظ الجدول'); reloadSoon();
        });
        qa('[data-edit]').forEach((b) => b.addEventListener('click', () => {
            const d = JSON.parse(b.dataset.edit);
            $('shDate').value = d.date; $('shRepeat').value = 1; rowsBox.textContent = '';
            d.slots.forEach((s) => addRow(s.from, s.to, s.user));
            reveal(); builder.scrollIntoView({ behavior: 'smooth' });
        }));
    }
    bindDelete('data-del-shift', '/api/shifts/', 'حذف جدول هذا اليوم؟', 'تم حذف الجدول');

    const mtSave = $('mtSave');
    if (mtSave) mtSave.addEventListener('click', () => {
        const att = qa('#mtForm .picks input:checked').map((c) => c.value);
        saveWith(mtSave, post('/api/meetings', { title: $('mtTitle').value, date: $('mtDate').value, summary: $('mtSummary').value, decisions: $('mtDecisions').value.split('\n'), attendees: att }), 'تم حفظ الاجتماع');
    });
    bindDelete('data-del-meeting', '/api/meetings/', 'حذف هذا الاجتماع من الأرشيف؟', 'تم حذف الاجتماع');

    // ── تبويبات صفحة الملف الشخصي ──
    const pTabs = $('pTabs');
    if (pTabs) {
        const tabs = qa('a[data-tab]', pTabs), panes = qa('.ptab');
        const resizeCharts = () => { if (window.Chart && Chart.instances) Object.values(Chart.instances).forEach((c) => { try { c.resize(); } catch (e) {} }); };
        const show = (name, push) => {
            if (!panes.some((p) => p.dataset.pane === name)) name = 'overview';
            tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
            panes.forEach((p) => p.classList.toggle('on', p.dataset.pane === name));
            if (push) { try { history.replaceState(null, '', '#' + name); } catch (e) {} }
            resizeCharts();
        };
        tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab, true)));
        show(location.hash.slice(1) || 'overview');
        window.addEventListener('beforeprint', () => { document.body.classList.add('all-tabs'); resizeCharts(); });
        window.addEventListener('afterprint', () => document.body.classList.remove('all-tabs'));
    }
})();
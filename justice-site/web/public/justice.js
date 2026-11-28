(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);

  // طباعة + تأكيد الحذف (الـ CSP يمنع الأكواد داخل الصفحة، فكلها هنا)
  // الطباعة: app.js يتكفل فيها في الصفحات العادية، وهنا فقط لصفحة الورقة المستقلة
  if (document.body.classList.contains('paperbody')) document.addEventListener('click', (e) => { if (e.target.closest('[data-print]')) window.print(); });
  document.addEventListener('submit', (e) => {
    const m = e.target.getAttribute('data-confirm');
    if (m && !confirm(m)) e.preventDefault();
  });

  // اختيار المواطنين: بحث أثناء الكتابة + حقول مخفية بنفس اسم الحقل
  document.querySelectorAll('.picker').forEach((el) => {
    const name = el.dataset.name, multi = el.dataset.multi === '1';
    let sel = [];
    try { sel = JSON.parse(el.dataset.init || '[]'); } catch { sel = []; }
    el.innerHTML = '<div class="chips"></div><input type="text" autocomplete="off" placeholder="اكتب اسم المواطن أو رقم هويته..."><div class="list" hidden></div>';
    const chips = $('.chips', el), input = $('input', el), list = $('.list', el);
    let timer, seq = 0;

    const draw = () => {
      chips.innerHTML = '';
      sel.forEach((s, i) => {
        const c = document.createElement('span');
        c.textContent = s.name + ' ';
        const x = document.createElement('button'); x.type = 'button'; x.textContent = '×';
        x.onclick = () => { sel.splice(i, 1); draw(); };
        const h = document.createElement('input'); h.type = 'hidden'; h.name = name; h.value = s.ref;
        c.append(x, h); chips.append(c);
      });
      input.style.display = !multi && sel.length ? 'none' : '';
    };
    const find = async (q) => {
      const my = ++seq;
      try {
        const r = await fetch('/justice/api/citizens?q=' + encodeURIComponent(q), { credentials: 'same-origin' });
        if (!r.ok || my !== seq) return;
        const rows = await r.json();
        list.innerHTML = '';
        rows.filter((x) => !sel.some((s) => s.ref === x.ref)).forEach((x) => {
          const d = document.createElement('div');
          const n = document.createElement('span'); n.textContent = x.name;
          const s = document.createElement('small'); s.textContent = x.number || '';
          d.append(n, s);
          d.onclick = () => { multi ? sel.push(x) : (sel = [x]); input.value = ''; list.hidden = true; draw(); };
          list.append(d);
        });
        list.hidden = !list.children.length;
      } catch { /* ignore */ }
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => find(input.value.trim()), 200); });
    input.addEventListener('focus', () => find(input.value.trim()));
    document.addEventListener('click', (e) => { if (!el.contains(e.target)) list.hidden = true; });
    el.closest('form')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === input) e.preventDefault(); });
    draw();
  });

  // نموذج إصدار الورقة: يغير اسم الحقل الإضافي حسب النوع
  const type = $('#docType');
  if (type) {
    const sync = () => {
      const o = type.selectedOptions[0], extra = o.dataset.extra || '';
      $('#extraLabel').textContent = extra || 'حقل إضافي';
      const inp = $('#extraInput'); inp.placeholder = o.dataset.hint || '';
      inp.closest('label').style.display = extra ? '' : 'none';
    };
    type.addEventListener('change', sync); sync();
  }
})();

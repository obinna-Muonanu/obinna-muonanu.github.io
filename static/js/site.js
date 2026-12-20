// Public site behaviour: theme, navigation, filters, citations, lightbox, contact form.
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // Toast -------------------------------------------------------------------
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  }

  // Theme -------------------------------------------------------------------
  const root = document.documentElement;
  const themeBtn = $('.theme-toggle');
  function syncThemeLabel() {
    if (!themeBtn) return;
    const dark = root.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }
  syncThemeLabel();
  themeBtn?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncThemeLabel();
  });

  // Menus -------------------------------------------------------------------
  function toggle(btn, panel, open) {
    const isOpen = open ?? btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(isOpen)); panel.hidden = !isOpen;
    return isOpen;
  }
  const moreBtn = $('.nav-more'), moreMenu = $('#more-menu');
  moreBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggle(moreBtn, moreMenu); });
  document.addEventListener('click', (e) => { if (moreMenu && !moreMenu.hidden && !moreMenu.contains(e.target)) toggle(moreBtn, moreMenu, false); });
  moreMenu?.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(moreBtn, moreMenu, false); });

  const menuBtn = $('.menu-toggle'), mobileNav = $('#mobile-nav');
  menuBtn?.addEventListener('click', () => {
    const open = toggle(menuBtn, mobileNav);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menuBtn.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  });
  mobileNav?.addEventListener('click', (e) => { if (e.target.closest('a')) { toggle(menuBtn, mobileNav, false); menuBtn.querySelector('use').setAttribute('href', '#i-menu'); } });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (moreMenu && !moreMenu.hidden) { toggle(moreBtn, moreMenu, false); moreBtn.focus(); }
    if (mobileNav && !mobileNav.hidden) { toggle(menuBtn, mobileNav, false); menuBtn.focus(); }
  });

  // Active section on the home page ---------------------------------------------
  if (document.body.classList.contains('home') && 'IntersectionObserver' in window) {
    const links = $$('.nav-list a[data-section]');
    const byId = {}; links.forEach(a => { byId[a.dataset.section] = a; });
    const sections = $$('main > section');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        links.forEach(a => a.removeAttribute('aria-current'));
        const a = byId[en.target.id || ''];
        if (a) a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => io.observe(s));
  }

  // Filters -----------------------------------------------------------------------
  function announce(group, shown, total, noun) {
    const st = $('.filter-status');
    if (st) st.textContent = shown === total ? `Showing all ${total} ${noun}` : `Showing ${shown} of ${total} ${noun}`;
    const empty = $('.filter-empty');
    if (empty) empty.hidden = shown !== 0;
  }

  const chipGroup = $('[data-filter-group="projects"]');
  if (chipGroup) {
    const cards = $$('.project-card[data-category]');
    chipGroup.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      $$('.chip', chipGroup).forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
      const v = chip.dataset.value; let shown = 0;
      cards.forEach(c => { const ok = !v || c.dataset.category === v; c.hidden = !ok; if (ok) shown++; });
      $$('.proj-block').forEach(b => { b.hidden = !$$('.project-card:not([hidden])', b).length; });
      announce('projects', shown, cards.length, 'projects');
      try { history.replaceState(null, '', v ? '?category=' + encodeURIComponent(v) : location.pathname); } catch (e) {}
    });
    const initial = new URLSearchParams(location.search).get('category');
    if (initial) $$('.chip', chipGroup).find(c => c.dataset.value === initial)?.click();
  }

  const pubForm = $('[data-filter-group="pubs"]');
  if (pubForm) {
    const rows = $$('.pubs-page .pub');
    const run = () => {
      const f = Object.fromEntries(new FormData(pubForm)); let shown = 0;
      rows.forEach(r => { const ok = (!f.type || r.dataset.type === f.type) && (!f.status || r.dataset.status === f.status) && (!f.year || r.dataset.year === f.year); r.hidden = !ok; if (ok) shown++; });
      announce('pubs', shown, rows.length, 'outputs');
    };
    pubForm.addEventListener('change', run); pubForm.addEventListener('submit', e => e.preventDefault()); run();
  }

  const certForm = $('[data-filter-group="certs"]');
  if (certForm) {
    const tiles = $$('.certs-page .cert');
    const run = () => {
      const f = Object.fromEntries(new FormData(certForm)); const q = (f.q || '').toLowerCase().trim(); let shown = 0;
      tiles.forEach(t => { const ok = (!f.category || t.dataset.category === f.category) && (!q || t.dataset.search.includes(q)); t.hidden = !ok; if (ok) shown++; });
      announce('certs', shown, tiles.length, 'certifications');
    };
    certForm.addEventListener('input', run); certForm.addEventListener('submit', e => e.preventDefault()); run();
  }

  // Citations ---------------------------------------------------------------------
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
      ta.remove(); return ok;
    }
  }
  let openPop = null;
  function closePop() { if (openPop) { openPop.btn.setAttribute('aria-expanded', 'false'); openPop.el.remove(); openPop = null; } }
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.cite-btn');
    const choice = e.target.closest('.cite-pop button');
    if (choice && openPop) {
      const fmt = choice.dataset.fmt; const text = openPop.btn.dataset[fmt];
      const ok = await copy(text); const label = fmt === 'apa' ? 'APA' : 'BibTeX';
      const b = openPop.btn; closePop(); b.focus();
      toast(ok ? `${label} citation copied` : 'Copy failed. Select the text on the publication page instead.');
      return;
    }
    if (btn) {
      const same = openPop && openPop.btn === btn; closePop(); if (same) return;
      const el = document.createElement('div'); el.className = 'cite-pop'; el.setAttribute('role', 'menu');
      el.innerHTML = '<button type="button" role="menuitem" data-fmt="apa">Copy as APA</button><button type="button" role="menuitem" data-fmt="bibtex">Copy as BibTeX</button>';
      btn.parentNode.appendChild(el); btn.setAttribute('aria-expanded', 'true'); openPop = { btn, el };
      el.querySelector('button').focus();
      return;
    }
    if (openPop && !e.target.closest('.cite-pop')) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openPop) { const b = openPop.btn; closePop(); b.focus(); } });

  const citeBox = $('.cite-box');
  if (citeBox) {
    $$('.cite-tabs button', citeBox).forEach(t => t.addEventListener('click', () => {
      $$('.cite-tabs button', citeBox).forEach(x => x.setAttribute('aria-selected', String(x === t)));
      $$('.cite-text', citeBox).forEach(p => { p.hidden = p.dataset.format !== t.dataset.tab; });
    }));
    $('.cite-copy', citeBox).addEventListener('click', async () => {
      const visible = $$('.cite-text', citeBox).find(p => !p.hidden);
      toast(await copy(visible.textContent.trim()) ? 'Citation copied' : 'Copy failed. Select the text and copy it manually.');
    });
  }

  // Lightbox ------------------------------------------------------------------------
  const lb = $('#lightbox');
  if (lb) {
    const stage = $('.lb-stage', lb), cap = $('.lb-caption', lb), dl = $('.lb-download', lb);
    const prev = $('.lb-prev', lb), next = $('.lb-next', lb);
    let group = [], idx = 0, lastFocus = null;
    function render() {
      const el = group[idx]; const kind = el.dataset.kind || 'image';
      stage.innerHTML = '';
      if (kind === 'pdf') {
        const f = document.createElement('iframe'); f.src = el.dataset.src; f.title = el.dataset.caption || 'Document preview'; stage.appendChild(f);
      } else {
        const img = document.createElement('img'); img.src = el.dataset.src; img.alt = el.querySelector('img')?.alt || el.dataset.caption || ''; stage.appendChild(img);
      }
      cap.textContent = el.dataset.caption || '';
      if (el.dataset.download) { dl.hidden = false; dl.href = el.dataset.download; dl.setAttribute('download', ''); } else dl.hidden = true;
      prev.hidden = next.hidden = group.length < 2;
    }
    function open(el) {
      const name = el.dataset.lightbox;
      group = $$(`[data-lightbox="${CSS.escape(name)}"]`); idx = Math.max(0, group.indexOf(el));
      lastFocus = document.activeElement; lb.hidden = false; document.body.style.overflow = 'hidden';
      render(); $('.lb-close', lb).focus();
    }
    function close() { lb.hidden = true; stage.innerHTML = ''; document.body.style.overflow = ''; lastFocus?.focus(); }
    document.addEventListener('click', (e) => {
      const opener = e.target.closest('[data-lightbox-open]');
      if (opener) { const t = opener.closest('.cert')?.querySelector('[data-lightbox]'); if (t) open(t); return; }
      const t = e.target.closest('[data-lightbox]'); if (t) { e.preventDefault(); open(t); }
    });
    $('.lb-close', lb).addEventListener('click', close);
    prev.addEventListener('click', () => { idx = (idx - 1 + group.length) % group.length; render(); });
    next.addEventListener('click', () => { idx = (idx + 1) % group.length; render(); });
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage) close(); });
    document.addEventListener('keydown', (e) => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' && group.length > 1) next.click();
      if (e.key === 'ArrowLeft' && group.length > 1) prev.click();
      if (e.key === 'Tab') { // keep focus inside the dialog
        const f = $$('button:not([hidden]), a:not([hidden]), iframe', lb).filter(x => x.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  // Contact form ------------------------------------------------------------------
  const form = $('form.contact-form');
  if (form) {
    const status = $('.form-status', form);
    const rules = {
      name: v => v.trim().length >= 2 || 'Enter your full name.',
      email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Enter a valid email address, like name@example.com.',
      enquiry: v => !!v || 'Choose the nature of your enquiry.',
      subject: v => v.trim().length >= 3 || 'Add a short subject.',
      message: v => v.trim().length >= 10 || 'Write a message of at least 10 characters.',
    };
    function setErr(name, msg) {
      const el = form.elements[name]; const out = $('#' + el.getAttribute('aria-describedby'));
      if (msg) { el.setAttribute('aria-invalid', 'true'); if (out) out.textContent = msg; }
      else { el.removeAttribute('aria-invalid'); if (out) out.textContent = ''; }
    }
    Object.keys(rules).forEach(n => form.elements[n].addEventListener('blur', () => { const r = rules[n](form.elements[n].value); if (form.elements[n].value) setErr(n, r === true ? '' : r); }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let first = null;
      for (const [n, rule] of Object.entries(rules)) { const r = rule(form.elements[n].value); setErr(n, r === true ? '' : r); if (r !== true && !first) first = form.elements[n]; }
      if (first) { first.focus(); status.className = 'form-status err'; status.textContent = 'Check the highlighted fields.'; return; }
      const btn = form.querySelector('button[type="submit"]'); btn.disabled = true; btn.textContent = 'Sending…';
      status.className = 'form-status'; status.textContent = '';
      try {
        const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)) });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok !== false) { form.reset(); status.className = 'form-status ok'; status.textContent = data.message || 'Thank you. Your message has been sent and I will reply by email.'; }
        else {
          Object.entries(data.fields || {}).forEach(([k, m]) => setErr(k, m));
          const err = typeof data.error === 'string' ? data.error : (data.errors && data.errors[0] && data.errors[0].message);
          status.className = 'form-status err'; status.textContent = err || 'The message could not be sent. Try again in a moment.';
        }
      } catch (err) {
        status.className = 'form-status err'; status.textContent = 'You appear to be offline. Your message was not sent.';
      } finally { btn.disabled = false; btn.textContent = 'Send message'; }
    });
  }
})();

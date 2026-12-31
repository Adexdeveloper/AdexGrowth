/* Progressive enhancement: the content and navigation work without JavaScript. */
(() => {
  'use strict';
  const config = window.ADEX_CONFIG || { formMode: 'brief' };
  const root = document.body.dataset.root || './';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* Optional preference only. */ } },
  };
  let toastTimer;
  function toast(message) {
    const element = $('#toast');
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { element.hidden = true; }, 4500);
  }
  function download(filename, text, type = 'text/plain;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  const themeButtons = $$('.theme-toggle');
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
    store.set('adex-theme', theme);
  }
  setTheme(store.get('adex-theme') === 'dark' ? 'dark' : 'light');
  themeButtons.forEach(button => button.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  }));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function setMotion(enabled, persist = true) {
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
    $$('.motion-button').forEach(button => {
      button.setAttribute('aria-pressed', String(!enabled));
      const label = $('.motion-label', button);
      if (label) label.textContent = enabled ? 'Pause motion' : 'Enable motion';
    });
    if (persist) store.set('adex-motion', enabled ? 'on' : 'off');
  }
  setMotion(store.get('adex-motion') ? store.get('adex-motion') === 'on' : !reduced.matches, false);
  $$('.motion-button').forEach(button => button.addEventListener('click', () => {
    setMotion(document.documentElement.dataset.motion !== 'on');
  }));
  reduced.addEventListener?.('change', event => setMotion(!event.matches, false));
  const menuButton = $('.menu-toggle');
  const mobileMenu = $('#mobile-nav');
  function closeMenu() {
    if (mobileMenu) mobileMenu.hidden = true;
    menuButton?.setAttribute('aria-expanded', 'false');
  }
  menuButton?.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!open));
    mobileMenu.hidden = open;
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  $$('#mobile-nav a').forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('resize', () => { if (window.innerWidth > 720) closeMenu(); }, { passive: true });
  if ('IntersectionObserver' in window && document.documentElement.dataset.motion !== 'off') {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.07 });
    $$('.reveal').forEach(element => {
      element.classList.add('is-ready');
      observer.observe(element);
    });
  }
  const art = $('.hero-art');
  if (art && window.matchMedia('(pointer:fine)').matches) {
    const sculpture = $('.sculpture', art);
    art.addEventListener('pointermove', event => {
      if (document.documentElement.dataset.motion === 'off') return;
      const rect = art.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      if (sculpture) sculpture.style.rotate = `${-y} ${x} 0 ${Math.min(12, Math.hypot(x, y) * 18)}deg`;
      art.style.setProperty('--cursor-x', String(x));
      art.querySelector('.portrait-stage')?.style.setProperty('--px', `${x * 12}px`);
      art.querySelector('.portrait-stage')?.style.setProperty('--py', `${y * 12}px`);
    });
    art.addEventListener('pointerleave', () => {
      if (sculpture) sculpture.style.rotate = 'none';
      art.querySelector('.portrait-stage')?.style.setProperty('--px', '0px');
      art.querySelector('.portrait-stage')?.style.setProperty('--py', '0px');
    });
  }
  const portfolio = $('#portfolio-grid');
  if (portfolio) {
    const cards = $$('.work-card', portfolio);
    const filterButtons = $$('.filter-button');
    const search = $('#portfolio-search');
    const count = $('#result-count');
    const empty = $('#empty-state');
    const load = $('#load-more');
    const loadWrap = $('.load-more');
    let category = 'all';
    let visibleLimit = 8;
    function filter() {
      const query = (search?.value || '').trim().toLowerCase();
      const matches = cards.filter(card => (category === 'all' || card.dataset.category.split(/\s+/).includes(category))
        && card.dataset.search.toLowerCase().includes(query));
      cards.forEach(card => { card.hidden = true; });
      matches.slice(0, visibleLimit).forEach(card => { card.hidden = false; });
      if (count) count.textContent = `${matches.length} portfolio project${matches.length === 1 ? '' : 's'}`;
      if (empty) empty.hidden = matches.length !== 0;
      if (loadWrap) loadWrap.hidden = matches.length <= visibleLimit;
    }
    filterButtons.forEach(button => button.addEventListener('click', () => {
      category = button.dataset.filter;
      visibleLimit = 8;
      filterButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      filter();
    }));
    $$('.video-category-card').forEach(link => link.addEventListener('click', event => {
      const key = link.dataset.videoCategory;
      const target = filterButtons.find(button => button.dataset.filter === key);
      if (target) { event.preventDefault(); target.click(); $('#video-filters')?.scrollIntoView({block:'start', behavior:reduced.matches?'instant':'smooth'}); }
    }));
    search?.addEventListener('input', () => { visibleLimit = 8; filter(); });
    load?.addEventListener('click', () => { visibleLimit += 8; filter(); });
    $('#reset-filters')?.addEventListener('click', () => {
      category = 'all'; search.value = ''; visibleLimit = 8;
      filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === 'all')));
      filter(); search.focus();
    });
    filter();
  }
  $$('.print-project').forEach(button => button.addEventListener('click', () => window.print()));
  $$('.copy-link').forEach(button => button.addEventListener('click', async () => {
    if (!/^https?:$/.test(location.protocol)) {
      toast('No public link exists in this offline preview. Share the downloaded HTML file or project brief instead.');
      return;
    }
    try { await navigator.clipboard.writeText(location.href); toast('Project link copied.'); }
    catch { toast('Copy the page address from your browser to share this project.'); }
  }));
  const back = $('#back-top');
  window.addEventListener('scroll', () => { if (back) back.hidden = window.scrollY < 700; }, { passive: true });
  back?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' }));
  if (config.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email)) {
    $$('[data-email-link]').forEach(link => { link.href = `mailto:${config.email}`; link.textContent = config.email; link.hidden = false; });
  }
  if (config.whatsapp && /^\d{8,15}$/.test(config.whatsapp)) {
    $$('[data-whatsapp-link]').forEach(link => {
      link.href = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent('Hello AdexGrowth, I visited your portfolio and would like to discuss my project. Can we talk about what I need?')}`;
      link.hidden = false;
    });
  }
  if (config.bookingUrl && /^https:\/\//.test(config.bookingUrl)) {
    $$('[data-booking-link]').forEach(link => { link.href = config.bookingUrl; link.hidden = false; });
  }
  const form = $('#project-form');
  if (form) {
    const params = new URLSearchParams(window.ADEX_PREVIEW_PARAMS || location.search);
    const service = $('#service');
    const tier = $('#package');
    if ([...service.options].some(option => option.value === params.get('service'))) service.value = params.get('service');
    if ([...tier.options].some(option => option.value === params.get('package'))) tier.value = params.get('package');
    const submit = $('#project-submit');
    const note = $('#form-mode-note');
    const status = $('#form-status');
    const downloadButton = $('#download-brief');
    const enquiry = $('#enquiry');
    if (params.get('service') === 'support') { enquiry.value = 'support'; service.value = 'support'; }
    const endpoint = config.formEndpoint && /^\/(?!\/)/.test(config.formEndpoint) ? config.formEndpoint : '';
    const email = () => enquiry.value === 'support' ? config.supportEmail : enquiry.value === 'info' ? config.infoEmail : config.email;
    const isEmail = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email() || '');
    function refresh() {
      submit.textContent = endpoint ? 'Submit enquiry' : 'Open email with my brief';
      note.textContent = endpoint ? 'Your enquiry will be submitted to the configured service.' : 'Email draft mode: your email application opens with a prepared brief. Nothing is sent until you send it.';
      submit.disabled = false;
    }
    refresh();
    enquiry.addEventListener('change', () => { if (enquiry.value === 'support') service.value = 'support'; else if (service.value === 'support') service.value = ''; });
    service.addEventListener('change', () => { enquiry.value = service.value === 'support' ? 'support' : 'project'; });
    function brief(data) {
      return [
        'ADEXGROWTH - '+(enquiry.value === 'support' ? 'SUPPORT REQUEST' : enquiry.value === 'info' ? 'GENERAL ENQUIRY' : 'PROJECT ENQUIRY'), '',
        `Name: ${data.get('name')}`, `Email: ${data.get('email')}`,
        `Business: ${data.get('business') || 'Not supplied'}`, `Website: ${data.get('website') || 'Not supplied'}`,
        `Service: ${service.selectedOptions[0].textContent.trim()}`, `Package: ${tier.selectedOptions[0].textContent.trim()}`,
        `Budget: ${data.get('budget') || 'Not supplied'}`, `Timeline: ${data.get('timeline')}`, '',
        'PROJECT BRIEF', String(data.get('message')), '', 'Consent to contact about this enquiry: yes.',
        'No booking, payment or service agreement is created by preparing this brief.'
      ].join('\n');
    }
    function show(message, error=false) { status.textContent=message;status.classList.toggle('error',error);status.hidden=false; }
    function validData() {
      if (!form.reportValidity()) return null;
      const data = new FormData(form);
      if (String(data.get('bot-field') || '').trim()) { show('Please leave the hidden spam-prevention field empty.',true); return null; }
      return data;
    }
    downloadButton?.addEventListener('click', () => { const data=validData();if(!data)return;download('AdexGrowth-project-brief.txt',brief(data));show('Your brief has been downloaded. No information was submitted or stored by this website.'); });
    form.addEventListener('submit', async event => {
      event.preventDefault();const data=validData();if(!data)return;
      if (endpoint) {
        submit.disabled=true;show('Submitting your enquiry…');
        try {
          const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(data))});
          const result=await response.json();if(!response.ok||result.accepted!==true)throw Error('Submission not accepted');
          show('Your enquiry was accepted by the configured service.');form.reset();
        } catch { show('Your enquiry could not be confirmed. Please try again or download your brief and email us directly.',true); }
        finally {submit.disabled=false;}
      } else if (isEmail()) {
        window.location.href=`mailto:${email()}?subject=${encodeURIComponent(enquiry.value==='support'?'AdexGrowth support request':enquiry.value==='info'?'AdexGrowth general enquiry':'AdexGrowth project enquiry')}&body=${encodeURIComponent(brief(data))}`;
        show('Your email application has been requested. Review and send the message there; this website has not sent an email.');
      } else { show('No email destination is configured. Download your brief instead.',true); }
    });
  }
})();

/* Accessible social image gallery */
(function(){function initSocial(){const dialog=document.getElementById('social-lightbox');if(!dialog)return;let trigger=null;const target=dialog.querySelector('.social-lightbox-image');const caption=dialog.querySelector('.social-lightbox-caption');document.querySelectorAll('[data-social-zoom]').forEach(button=>button.addEventListener('click',()=>{trigger=button;const image=button.querySelector('img');target.src=image.currentSrc||image.src;target.alt=image.alt;caption.textContent=image.alt;dialog.showModal();dialog.querySelector('[data-social-close]').focus()}));dialog.querySelector('[data-social-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>{target.removeAttribute('src');if(trigger)trigger.focus()});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSocial);else initSocial();})();

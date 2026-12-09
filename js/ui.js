/* Interface compartilhada: ícones, tema, toasts, modais e gráficos. */
const ICONS = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  income: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h.01"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  bill: '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2z"/><path d="M8 8h8M8 12h8"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', ul: '<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  pct: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>'
};

const UI = {
  icon: n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`,
  toast(msg, type = 'ok') {
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg;
    U.$('#toasts').appendChild(t); setTimeout(() => t.remove(), 3500);
  },
  /** Modal com formulário. onSubmit(form) pode retornar false para manter aberto. */
  modal(title, body, { submit = 'Salvar', onSubmit } = {}) {
    const d = document.createElement('dialog'); d.className = 'modal';
    d.innerHTML = `<form><header><h2>${title}</h2><button type="button" class="icon-btn" data-x aria-label="Fechar">${UI.icon('x')}</button></header><div class="mbody">${body}</div><footer><button type="button" class="btn ghost" data-x>${onSubmit ? 'Cancelar' : 'Fechar'}</button>${onSubmit ? `<button class="btn primary">${submit}</button>` : ''}</footer></form>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
    d.addEventListener('close', () => d.remove());
    d.querySelector('form').addEventListener('submit', e => { e.preventDefault(); if (onSubmit(e.target) !== false) d.close(); });
    d.showModal(); return d;
  },
  confirm(title, msg, ok = 'Excluir', cls = 'danger') {
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'modal';
      d.innerHTML = `<form method="dialog"><header><h2>${title}</h2></header><div class="mbody"><p>${msg}</p></div><footer><button value="no" class="btn ghost">Cancelar</button><button value="yes" class="btn ${cls}">${ok}</button></footer></form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => { res(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
    });
  }
};

const Theme = {
  apply(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('mf:theme', t); } catch (e) {}
    U.$('#themeBtn').innerHTML = UI.icon(t === 'dark' ? 'sun' : 'moon');
  },
  init() { this.apply(Store.db.settings.theme || document.documentElement.dataset.theme || 'dark'); },
  toggle() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; this.apply(t); Store.update(db => { db.settings.theme = t; }); }
};

const Charts = {
  list: [],
  colors() {
    const s = getComputedStyle(document.documentElement), g = n => s.getPropertyValue(n).trim();
    return { text: g('--muted'), grid: g('--border'), track: g('--surface2'), surface: g('--surface'), blue: g('--blue'), green: g('--green'), gray: g('--gray'), amber: g('--amber'), red: g('--red'),
      palette: [g('--blue'), g('--green'), g('--gray'), '#60a5fa', '#34d399', '#94a3b8', '#93c5fd', '#6ee7b7'] };
  },
  destroy() { this.list.forEach(c => c.destroy()); this.list = []; },
  make(id, cfg) {
    const cv = U.$('#' + id); if (!cv) return;
    if (typeof Chart === 'undefined') { cv.parentElement.innerHTML = '<p class="empty">Chart.js não carregou. Conecte-se à internet ou salve chart.umd.min.js na pasta vendor/.</p>'; return; }
    const c = this.colors(); Chart.defaults.color = c.text; Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    cfg.options = { responsive: true, maintainAspectRatio: false, ...cfg.options };
    this.list.push(new Chart(cv, cfg));
  }
};

/* Utilitários gerais. Dinheiro é sempre guardado em CENTAVOS (inteiros); meses como 'AAAA-MM'. */
const U = {
  $: (s, r = document) => r.querySelector(s),
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
  brl: c => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((c || 0) / 100),
  pct: v => v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%',
  fromCents: c => (c / 100).toFixed(2).replace('.', ','),
  /** "1.234,56" | "1234.56" | "R$ 50" -> centavos; null se inválido */
  toCents(v) {
    let s = String(v ?? '').replace(/R\$|\s/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : null;
  },
  ym: (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
  isYM: s => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s),
  isDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    const [y, m, d] = s.split('-').map(Number), t = new Date(y, m - 1, d);
    return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
  },
  addMonth(ym, n) { const [y, m] = ym.split('-').map(Number); return U.ym(new Date(y, m - 1 + n, 1)); },
  monthLabel(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); },
  shortMonth(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + String(y).slice(2); }
};

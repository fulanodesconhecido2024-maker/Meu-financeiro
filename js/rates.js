/* Taxas públicas do Banco Central (CDI diário = série 12; IPCA 12 meses = série 13522), com cache no navegador.
 * Sem internet: usa o cache; se nunca baixou, o CDI usa o "CDI anual de referência" digitado pelo usuário. */
const Rates = {
  KEY: 'mf:rates', status: 'idle',
  data: { cdi: {}, ipca12: null, from: null, fetchedDay: null, updatedAt: null },
  load() { try { const r = JSON.parse(localStorage.getItem(this.KEY)); if (r && r.cdi) this.data = r; } catch (e) {} },
  lastDay() { const k = Object.keys(this.data.cdi); return k.length ? k.reduce((a, b) => a > b ? a : b) : null; },
  async refresh(minDate) {
    if (window.claude) return false; // página hospedada: o Banco Central é bloqueado; use o CDI de referência
    const d = this.data, today = new Date().toLocaleDateString('sv-SE');
    if (d.fetchedDay === today && (!minDate || (d.from && d.from <= minDate))) return false;
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };
    const br = s => s.split('-').reverse().join('/');
    this.status = 'loading';
    try {
      const next = { ...d }, from = minDate && (!d.from || minDate < d.from) ? minDate : d.from || minDate;
      if (from) {
        const rows = await get(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial=${br(from)}&dataFinal=${br(today)}`);
        next.cdi = {}; rows.forEach(r => { next.cdi[r.data.split('/').reverse().join('-')] = parseFloat(r.valor); }); next.from = from;
      }
      const ip = await get('https://api.bcb.gov.br/dados/serie/bcdata.sgs.13522/dados/ultimos/1?formato=json');
      next.ipca12 = parseFloat(ip[0].valor); next.fetchedDay = today; next.updatedAt = new Date().toISOString();
      this.data = next; this.status = 'ok';
      try { localStorage.setItem(this.KEY, JSON.stringify(next)); } catch (e) {}
      return true;
    } catch (e) { this.status = 'error'; return false; }
  },
  /** Atualiza em segundo plano (só se houver aportes com rentabilidade) e redesenha a tela. */
  sync() {
    const db = Store.db; if (!db.investments.some(v => v.kind && v.kind !== 'none')) return;
    this.refresh(Calc.earliestCdi(db)).then(ok => ok && Store.emit());
  }
};

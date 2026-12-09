/* Sincronização entre dispositivos: só quando a página roda hospedada no claude.ai (window.claude).
 * Dados em data/users/<id>/ (privados de cada pessoa), um documento por coleção. Fora do claude.ai usa localStorage. */
const COLS = ['incomes', 'cards', 'purchases', 'installments', 'expenses', 'investments'];
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);

class CloudAdapter {
  constructor(col) {
    this.col = col; this.name = 'Nuvem (sincroniza entre dispositivos)'; this.cloud = true;
    this.last = {}; this.docs = {}; this.loaded = false; this.onRemote = null; this.pending = null;
    this.ready = new Promise((res, rej) => {
      col.onSnapshot(snap => {
        if (snap.metadata.fromCache && !this.loaded) return; // só aceita a resposta definitiva do servidor na 1ª leitura
        const docs = {}; snap.docs.forEach(d => { docs[d.id] = d.data(); });
        Object.entries(docs).forEach(([id, b]) => { this.last[id] = canon(b); });
        this.docs = docs;
        if (!this.loaded) { this.loaded = true; res(); }
        else if (!snap.metadata.hasPendingWrites && this.onRemote) this.onRemote(this.text()); // mudança vinda de outro dispositivo
      }, e => rej(e));
    });
    addEventListener('pagehide', () => this.flush());
  }
  text() {
    const m = this.docs.meta; if (!m) return null;
    const db = { schemaVersion: m.schemaVersion, updatedAt: m.updatedAt || null, settings: m.settings || {} };
    COLS.forEach(k => { db[k] = (this.docs[k] && this.docs[k].items) || []; });
    return JSON.stringify(db);
  }
  async read() { return this.text(); }
  async write(text) { this.pending = text; clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 600); }
  async flush() {
    if (!this.pending) return;
    const db = JSON.parse(this.pending); this.pending = null;
    const parts = { meta: { schemaVersion: db.schemaVersion, updatedAt: db.updatedAt, settings: db.settings || {} } };
    COLS.forEach(k => { parts[k] = { items: db[k] || [] }; });
    try {
      for (const [id, body] of Object.entries(parts)) { // só grava o que mudou
        const s = canon(body); if (this.last[id] === s) continue;
        await this.col.doc(id).set(body); this.last[id] = s;
      }
    } catch (e) {
      if (e && e.code === 'invalid_argument') { // acesso só de visualização: sem permissão para gravar na nuvem
        try { localStorage.setItem('mf:cloud-blocked', '1'); } catch (_) {}
        Store.adapter = LocalAdapter; Store.persist();
        UI.toast('Seu acesso é só de visualização: os dados ficam salvos apenas neste navegador.', 'error');
      } else UI.toast('Não foi possível sincronizar com a nuvem.', 'error');
    }
  }
  async stash(k, t) { try { localStorage.setItem('mf:' + k, t); } catch (e) {} }
}

const Cloud = {
  /** Nuvem se disponível e logado; senão localStorage. */
  async pick() {
    try {
      if (!window.claude || window.MF_LOCAL_ONLY || localStorage.getItem('mf:cloud-blocked')) return LocalAdapter;
      const limit = ms => new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms));
      const [db, user] = await Promise.race([Promise.all([claude.use('db'), claude.use('user')]), limit(10000)]);
      const id = db && user ? await user.id() : null;
      if (!id) return LocalAdapter;
      const a = new CloudAdapter(db.collection('data/users/' + id));
      await Promise.race([a.ready, limit(10000)]);
      return a;
    } catch (e) { return LocalAdapter; }
  }
};

/** Salva um arquivo: pelo recurso de downloads (página hospedada) ou pelo método clássico (arquivo local). Retorna true se salvou. */
async function saveFile(name, text, mime) {
  try {
    const d = window.claude && await claude.use('downloads');
    if (d) { await d.save({ filename: name, data: text }); return true; }
  } catch (e) { UI.toast('Não foi possível salvar o arquivo.', 'error'); return false; }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

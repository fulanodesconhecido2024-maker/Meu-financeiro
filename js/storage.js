/* Persistência: Adapter (troca futura por IndexedDB) + Schema (validação/migração) + Store (estado). */
const SCHEMA_VERSION = 2;

const LocalAdapter = {
  name: 'localStorage',
  async read() { return localStorage.getItem('mf:db'); },
  async write(text) { localStorage.setItem('mf:db', text); },
  async stash(key, text) { localStorage.setItem('mf:' + key, text); } // cópias de segurança
};

const Schema = {
  empty: () => ({ schemaVersion: SCHEMA_VERSION, updatedAt: null, settings: { theme: null },
    incomes: [], cards: [], purchases: [], installments: [], expenses: [], investments: [] }),
  // migrations[n] converte a versão n para n+1. Ex.: migrations[1] = db => { ...; return db; }
  migrations: { 1: db => { db.purchases = db.purchases || []; return db; } }, // v1 -> v2: compras parceladas
  migrate(db) {
    while (db.schemaVersion < SCHEMA_VERSION) {
      const fn = Schema.migrations[db.schemaVersion];
      if (!fn) throw new Error('Sem migração a partir da versão ' + db.schemaVersion);
      db = fn(db); db.schemaVersion++;
    }
    return db;
  },
  /** Receita: {id, name, amount(centavos), type:'monthly'|'once', start:'AAAA-MM', end:'AAAA-MM'|null} */
  incomeError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || !r.id) return 'id ausente';
    if (typeof r.name !== 'string' || !r.name.trim()) return 'informe a descrição';
    if (!Number.isInteger(r.amount) || r.amount <= 0) return 'o valor deve ser maior que zero';
    if (!['monthly', 'once'].includes(r.type)) return 'tipo inválido';
    if (!U.isYM(r.start)) return 'mês inicial inválido (use AAAA-MM)';
    if (r.end != null && (!U.isYM(r.end) || r.end < r.start)) return 'mês de término inválido ou anterior ao início';
    return null;
  },
  /** Cartão: {id, name, limit(centavos), closeDay 1-31, dueDay 1-31, invoice(centavos, valor informado)} */
  cardError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || !r.id) return 'id ausente';
    if (typeof r.name !== 'string' || !r.name.trim()) return 'informe o nome do cartão';
    if (!Number.isInteger(r.limit) || r.limit <= 0) return 'o limite deve ser maior que zero';
    for (const k of ['closeDay', 'dueDay']) if (!Number.isInteger(r[k]) || r[k] < 1 || r[k] > 31) return 'fechamento e vencimento devem ser dias entre 1 e 31';
    if (!Number.isInteger(r.invoice) || r.invoice < 0) return 'fatura atual inválida';
    if (r.invoices != null && (typeof r.invoices !== 'object' || Array.isArray(r.invoices))) return 'histórico de faturas inválido';
    if (r.color != null && !/^#[0-9a-fA-F]{6}$/.test(r.color)) return 'cor inválida';
    return null;
  },
  /** Compra parcelada: {id, name, cardId|null, total, each|null (null = divide igualmente), count, first 'AAAA-MM-DD', category} */
  purchaseError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || !r.id) return 'id ausente';
    if (typeof r.name !== 'string' || !r.name.trim()) return 'informe o nome da compra';
    if (!Number.isInteger(r.total) || r.total <= 0) return 'o valor total deve ser maior que zero';
    if (r.each != null && (!Number.isInteger(r.each) || r.each <= 0)) return 'valor da parcela inválido';
    if (!Number.isInteger(r.count) || r.count < 1 || r.count > 120) return 'o número de parcelas deve estar entre 1 e 120';
    if (!U.isDate(r.first)) return 'data da primeira parcela inválida';
    if (r.cardId != null && typeof r.cardId !== 'string') return 'cartão inválido';
    return null;
  },
  /** Parcela: {id, purchaseId, number, month 'AAAA-MM', amount, cardId|null, category, paid, paidAt|null, history:[{type:'paid'|'undone', at}]} */
  installmentError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || typeof r.purchaseId !== 'string') return 'id ausente';
    if (!Number.isInteger(r.number) || r.number < 1) return 'número inválido';
    if (!U.isYM(r.month)) return 'mês inválido';
    if (!Number.isInteger(r.amount) || r.amount <= 0) return 'valor inválido';
    if (typeof r.paid !== 'boolean') return 'situação inválida';
    if (!Array.isArray(r.history)) return 'histórico inválido';
    return null;
  },
  /** Despesa: {id, name, category, amount, dueDate 'AAAA-MM-DD', recurrence 'none'|'monthly', end|null, payment, cardId|null, paid:{'AAAA-MM': ISO}} */
  expenseError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || !r.id) return 'id ausente';
    if (typeof r.name !== 'string' || !r.name.trim()) return 'informe o nome da despesa';
    if (!Number.isInteger(r.amount) || r.amount <= 0) return 'o valor deve ser maior que zero';
    if (!U.isDate(r.dueDate)) return 'data de vencimento inválida';
    if (!['none', 'monthly'].includes(r.recurrence)) return 'recorrência inválida';
    if (r.end != null && (!U.isYM(r.end) || r.end < r.dueDate.slice(0, 7))) return 'mês de término inválido ou anterior ao vencimento';
    if (!['pix', 'debit', 'boleto', 'card', 'other'].includes(r.payment)) return 'forma de pagamento inválida';
    if (r.payment === 'card' && !r.cardId) return 'escolha o cartão (cadastre um em Cartões)';
    if (!r.paid || typeof r.paid !== 'object' || Array.isArray(r.paid)) return 'situação inválida';
    return null;
  },
  /** Aporte: {id, amount, date, type, description, kind 'none'|'cdi'|'pre'|'ipca', rate (% do CDI, % a.a. ou spread), exempt} */
  investmentError(r) {
    if (!r || typeof r !== 'object') return 'formato inválido';
    if (typeof r.id !== 'string' || !r.id) return 'id ausente';
    if (!Number.isInteger(r.amount) || r.amount <= 0) return 'o valor deve ser maior que zero';
    if (!U.isDate(r.date)) return 'data inválida';
    if (typeof r.type !== 'string' || !r.type.trim()) return 'informe o tipo de investimento';
    if (r.kind != null) {
      if (!['none', 'cdi', 'pre', 'ipca'].includes(r.kind)) return 'rentabilidade inválida';
      if (r.kind !== 'none' && (!Number.isFinite(r.rate) || r.rate < 0 || (r.kind !== 'ipca' && r.rate === 0))) return 'informe a taxa de rentabilidade';
    }
    return null;
  },
  /** Retorna {ok, errors, data}. Nunca importa parcialmente: qualquer erro recusa tudo. */
  validate(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, errors: ['O conteúdo não é um objeto JSON válido.'] };
    if (!Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1) return { ok: false, errors: ['schemaVersion ausente ou inválido.'] };
    if (raw.schemaVersion > SCHEMA_VERSION) return { ok: false, errors: [`Dados da versão ${raw.schemaVersion}, mais nova que este app (${SCHEMA_VERSION}).`] };
    let db;
    try { db = Schema.migrate(JSON.parse(JSON.stringify(raw))); } catch (e) { return { ok: false, errors: [e.message] }; }
    const d = Schema.empty(), errors = [];
    if (db.settings && typeof db.settings === 'object') d.settings = { ...d.settings, ...db.settings };
    for (const k of ['incomes', 'cards', 'purchases', 'installments', 'expenses', 'investments']) {
      if (db[k] === undefined) continue;
      if (!Array.isArray(db[k])) { errors.push(`"${k}" deve ser uma lista.`); continue; }
      const check = { incomes: Schema.incomeError, cards: Schema.cardError, purchases: Schema.purchaseError, installments: Schema.installmentError, expenses: Schema.expenseError, investments: Schema.investmentError }[k];
      if (!check) { d[k] = db[k]; continue; } // demais coleções serão validadas nas próximas etapas
      db[k].forEach((r, i) => { const e = check(r); e ? errors.push(`${{ cards: 'Cartão', purchases: 'Parcelamento', installments: 'Parcela', expenses: 'Despesa', investments: 'Aporte' }[k] || 'Receita'} ${i + 1}: ${e}.`) : d[k].push(r); });
    }
    d.updatedAt = typeof db.updatedAt === 'string' ? db.updatedAt : null;
    return errors.length ? { ok: false, errors } : { ok: true, errors: [], data: d };
  }
};

const Store = {
  db: Schema.empty(), month: U.ym(), subs: [], adapter: LocalAdapter, memoryOnly: false, warn: null,
  async init() {
    let raw = null;
    try { raw = await this.adapter.read(); }
    catch (e) { this.memoryOnly = true; this.warn = 'Armazenamento do navegador indisponível: os dados não serão salvos.'; }
    if (!raw) return;
    try {
      const obj = JSON.parse(raw), res = Schema.validate(obj);
      if (!res.ok) throw new Error(res.errors.join(' '));
      if (obj.schemaVersion < SCHEMA_VERSION) await this.adapter.stash('backup-pre-migration', raw);
      this.db = res.data;
    } catch (e) {
      try { await this.adapter.stash('corrupted-' + Date.now(), raw); } catch (_) {}
      this.warn = 'Os dados salvos estavam inválidos. Uma cópia foi preservada no navegador (chave mf:corrupted-*).';
    }
  },
  /** Única porta de escrita: muta, salva automaticamente e notifica a interface. */
  update(fn) { fn(this.db); this.db.updatedAt = new Date().toISOString(); this.persist(); this.emit(); },
  persist() {
    if (this.memoryOnly) return;
    this.adapter.write(JSON.stringify(this.db)).catch(() => { this.memoryOnly = true; UI.toast('Não foi possível salvar os dados.', 'error'); });
  },
  subscribe(fn) { this.subs.push(fn); },
  emit() { this.subs.forEach(f => f()); },
  setMonth(ym) { this.month = ym; this.emit(); },
  exportJSON() { return JSON.stringify({ app: 'meu-financeiro', exportedAt: new Date().toISOString(), data: this.db }, null, 2); },
  async importJSON(text) {
    let obj; try { obj = JSON.parse(text); } catch (e) { return { ok: false, errors: ['O arquivo não é um JSON válido.'] }; }
    const res = Schema.validate(obj && obj.app === 'meu-financeiro' && obj.data ? obj.data : obj);
    if (!res.ok) return res;
    try { await this.adapter.stash('backup-before-import', JSON.stringify(this.db)); } catch (_) {}
    this.db = res.data; this.persist(); this.emit(); return res;
  },
  /** Mudança vinda de outro dispositivo (já gravada na nuvem): só atualiza a tela. */
  replaceFromRemote(text) {
    try {
      const res = Schema.validate(JSON.parse(text));
      if (!res.ok || JSON.stringify(res.data) === JSON.stringify(this.db)) return;
      this.db = res.data; this.emit();
    } catch (e) {}
  },
  reset() {
    this.adapter.stash('backup-before-reset', JSON.stringify(this.db)).catch(() => {});
    this.db = Schema.empty(); this.persist(); this.emit();
  }
};

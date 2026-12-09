/* Cálculos financeiros (tudo em centavos).
 * REGRA ANTI-DUPLICIDADE: cada compromisso é contado UMA vez, pela sua unidade:
 *  - despesa avulsa/fixa (expenses) ou parcela (installments);
 *  - itens com cardId são só ACOMPANHAMENTO: o custo do cartão é o total da fatura digitado ("cartões");
 *  - itens sem cardId entram em "despesas" / "parcelas sem cartão";
 *  - pagar fatura/parcela só muda o status (paid), nunca soma outro gasto.
 * Formas esperadas (Etapas 2-4): expense {amount,dueDate,cardId?,category}, installment {amount,month,cardId?,paid,category}, investment {amount,date}. */
const Calc = {
  sum: (a, f) => a.reduce((s, x) => s + f(x), 0),
  inMonth: (v, ym) => (v || '').slice(0, 7) === ym,
  /** Despesa ocorre em ym? Única: só no mês do vencimento; mensal: do mês do vencimento até `end` (ou sem fim). */
  occurs: (e, ym) => e.recurrence === 'monthly' ? e.dueDate.slice(0, 7) <= ym && (!e.end || ym <= e.end) : e.dueDate.slice(0, 7) === ym,
  dueDate(e, ym) { const [y, m] = ym.split('-').map(Number); return Cards.date(y, m - 1, +e.dueDate.slice(8)); },
  /** Alertas: contas e parcelas (sem cartão) pendentes + faturas, de 30 dias atrás até `days` à frente. */
  upcoming(db, days = 7, today = new Date()) {
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()), cur = U.ym(t), out = [];
    const diff = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
    const pcs = Object.fromEntries(db.purchases.map(p => [p.id, p]));
    [-1, 0, 1].forEach(o => {
      const ym = U.addMonth(cur, o), [y, m] = ym.split('-').map(Number);
      db.expenses.filter(e => !e.cardId && Calc.occurs(e, ym) && !(e.paid || {})[ym]).forEach(e => {
        const d = Calc.dueDate(e, ym), n = diff(d); if (n >= -30 && n <= days) out.push({ kind: 'Conta', name: e.name, amount: e.amount, date: d, n }); });
      db.installments.filter(p => p.month === ym && !p.paid && !p.cardId && pcs[p.purchaseId]).forEach(p => {
        const pc = pcs[p.purchaseId], d = Cards.date(y, m - 1, +pc.first.slice(8)), n = diff(d);
        if (n >= -30 && n <= days) out.push({ kind: 'Parcela', name: `${pc.name} ${p.number}/${pc.count}`, amount: p.amount, date: d, n }); });
    });
    db.cards.forEach(c => { const i = Cards.info(c, today); if (c.invoice && i.dueIn <= days) out.push({ kind: 'Fatura', name: c.name, amount: c.invoice, date: i.due, n: i.dueIn }); });
    return out.sort((a, b) => a.n - b.n);
  },
  incomesOf: (db, ym) => db.incomes.filter(i => i.type === 'once' ? i.start === ym : i.start <= ym && (!i.end || ym <= i.end)),
  /** Fatura = o TOTAL digitado pelo usuário, na fatura que vence em ym. Parcelas/despesas com cartão são só acompanhamento. */
  cardInvoice: (db, c, ym) => c.invoices ? c.invoices[ym] || 0 : Cards.info(c).dueYM === ym ? c.invoice || 0 : 0, // invoices = histórico {AAAA-MM: total}
  month(db, ym) {
    const S = Calc.sum, inc = Calc.incomesOf(db, ym);
    const exp = db.expenses.filter(e => Calc.occurs(e, ym));
    const par = db.installments.filter(p => p.month === ym);
    const renda = S(inc.filter(i => i.type === 'monthly'), i => i.amount);
    const receitas = S(inc, i => i.amount);
    const despesas = S(exp.filter(e => !e.cardId), e => e.amount);
    const cartoes = S(db.cards, c => Calc.cardInvoice(db, c, ym)); // custo do cartão = total da fatura digitado
    const parcelas = S(par, p => p.amount);
    const parcelasPendentes = S(par.filter(p => !p.paid), p => p.amount);
    const obrigacoes = cartoes + S(par.filter(p => !p.cardId), p => p.amount);
    const comprometido = despesas + obrigacoes;
    const investido = S(db.investments.filter(v => Calc.inMonth(v.date, ym)), v => v.amount);
    return { renda, receitas, despesas, cartoes, parcelas, parcelasPendentes, obrigacoes, comprometido, investido,
      saldo: receitas - comprometido - investido, pct: renda > 0 ? comprometido / renda * 100 : null };
  },
  earliestCdi: db => db.investments.filter(v => v.kind === 'cdi').map(v => v.date).sort()[0] || null,
  bizDays(from, to) { let n = 0; for (let t = Date.parse(from) + 864e5; t <= Date.parse(to); t += 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) n++; } return n; }, // feriados ignorados
  /** Rendimento estimado de um aporte até hoje (centavos). IR regressivo; isento para LCI/LCA. CDI: composto dia a dia desde o dia seguinte ao aporte. */
  yieldOf(v, cdiAnnual, today = new Date().toLocaleDateString('sv-SE')) {
    const kind = v.kind || 'none', r = (v.rate || 0) / 100, R = Rates.data;
    if (kind === 'none' || v.date >= today) return { gross: 0, net: 0, ok: true };
    const cal = (Date.parse(today) - Date.parse(v.date)) / 864e5, bd = Calc.bizDays(v.date, today);
    let f = null;
    if (kind === 'cdi') {
      const ds = Object.keys(R.cdi).filter(d => d > v.date && d <= today);
      if (ds.length) f = ds.reduce((a, d) => a * (1 + R.cdi[d] / 100 * r), 1);
      else if (cdiAnnual) f = Math.pow(1 + (Math.pow(1 + cdiAnnual / 100, 1 / 252) - 1) * r, bd);
    } else if (kind === 'pre') f = Math.pow(1 + r, bd / 252);
    else if (kind === 'ipca' && R.ipca12 != null) f = Math.pow((1 + R.ipca12 / 100) * (1 + r), cal / 365);
    if (f == null) return { gross: 0, net: 0, ok: false };
    const gross = Math.round(v.amount * (f - 1)), ir = v.exempt ? 0 : cal <= 180 ? .225 : cal <= 360 ? .2 : cal <= 720 ? .175 : .15;
    return { gross, net: Math.round(gross * (1 - ir)), ok: true };
  },
  year: (db, y) => Array.from({ length: 12 }, (_, i) => { const ym = `${y}-${String(i + 1).padStart(2, '0')}`; return { ym, ...Calc.month(db, ym) }; }),
  byCategoryYear(db, y) {
    const t = {}; for (let i = 1; i <= 12; i++) Calc.byCategory(db, `${y}-${String(i).padStart(2, '0')}`).forEach(([c, v]) => { t[c] = (t[c] || 0) + v; });
    return Object.entries(t).sort((a, b) => b[1] - a[1]);
  },
  /** Parcelas pendentes por mês, separando as do cartão (acompanhamento) das fora do cartão. */
  projection: (db, ym, n = 12) => Array.from({ length: n }, (_, i) => {
    const m = U.addMonth(ym, i), p = db.installments.filter(x => x.month === m && !x.paid);
    return { ym: m, card: Calc.sum(p.filter(x => x.cardId), x => x.amount), own: Calc.sum(p.filter(x => !x.cardId), x => x.amount) };
  }),
  series: (db, ym, n = 6) => Array.from({ length: n }, (_, i) => { const m = U.addMonth(ym, i - n + 1); return { ym: m, ...Calc.month(db, m) }; }),
  byCategory(db, ym) {
    const t = {}, add = (c, v) => { c = c || 'Outros'; t[c] = (t[c] || 0) + v; };
    db.expenses.filter(e => Calc.occurs(e, ym)).forEach(e => add(e.category, e.amount));
    db.installments.filter(p => p.month === ym).forEach(p => add(p.category, p.amount));
    return Object.entries(t).sort((a, b) => b[1] - a[1]);
  },
  investSeries: (db, ym, n = 6) => Array.from({ length: n }, (_, i) => {
    const m = U.addMonth(ym, i - n + 1), all = db.investments.filter(v => (v.date || '').slice(0, 7) <= m);
    return { ym: m, valor: Calc.sum(all.filter(v => Calc.inMonth(v.date, m)), v => v.amount), acumulado: Calc.sum(all, v => v.amount) };
  })
};

/* Datas do cartão. "Fatura atual" = a fatura com o PRÓXIMO vencimento (aberta ou já fechada, ainda não paga).
 * Dias fora do mês (ex.: 31 em fevereiro) usam o último dia do mês; a virada de mês/ano é tratada por Date. */
const Cards = {
  date(y, m, day) { const b = new Date(y, m, 1), y2 = b.getFullYear(), m2 = b.getMonth(); return new Date(y2, m2, Math.min(day, new Date(y2, m2 + 1, 0).getDate())); },
  next(day, t) { let d = Cards.date(t.getFullYear(), t.getMonth(), day); if (d < t) d = Cards.date(t.getFullYear(), t.getMonth() + 1, day); return d; },
  info(card, today = new Date()) {
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const close = Cards.next(card.closeDay, t), due = Cards.next(card.dueDay, t);
    const diff = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
    return { close, due, closeIn: diff(close), dueIn: diff(due), dueYM: U.ym(due) };
  }
};

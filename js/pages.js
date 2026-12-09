/* Páginas. Cada uma: { title, render(elemento) }. */
const Pages = {};
const stat = (i, ic, l, v, h, tone, extra = '') => `<article class="card stat ${tone}" style="--i:${i}"><div class="ico">${UI.icon(ic)}</div><div class="sb"><span>${l}</span><strong>${v}</strong><small>${h}</small>${extra}</div></article>`;
const box = (id, ok, msg) => `<div class="cbox">${ok ? `<canvas id="${id}"></canvas>` : `<p class="empty">${msg}</p>`}</div>`;

/* ---------- Dashboard ---------- */
Pages.dashboard = {
  title: 'Dashboard',
  render(el) {
    const db = Store.db, ym = Store.month, m = Calc.month(db, ym), p = m.pct, C = Charts.colors(), k = U.brl;
    const cat = Calc.byCategory(db, ym), ser = Calc.series(db, ym), inv = Calc.investSeries(db, ym);
    const hasEvo = ser.some(s => s.receitas || s.comprometido), hasInv = inv.some(s => s.valor || s.acumulado);
    const pTone = p == null ? 'blue' : p >= 100 ? 'red' : p >= 70 ? 'amber' : 'blue';
    const bar = `<div class="bar"><i style="width:${Math.min(p || 0, 100)}%"></i></div>`;
    el.innerHTML = `<section class="grid stats">${[
      ['income', 'Renda mensal cadastrada', k(m.renda), m.renda ? 'Rendas recorrentes ativas' : 'Cadastre em Renda', 'blue'],
      ['up', 'Total de receitas', k(m.receitas), 'Recorrentes + extras do mês', 'green'],
      ['bill', 'Total de despesas', k(m.despesas), 'Contas fora do cartão (sem parcelas)', 'gray'],
      ['card', 'Comprometido com cartões', k(m.cartoes), 'Faturas que vencem no mês', 'blue'],
      ['cal', 'Parcelas do mês', k(m.parcelas), 'Pendentes: ' + k(m.parcelasPendentes) + ' · as do cartão já estão na fatura', 'gray'],
      ['income', 'Saldo disponível', k(m.saldo), 'Após compromissos e aportes', m.saldo < 0 ? 'red' : 'green'],
      ['trend', 'Investido no mês', k(m.investido), 'Aportes do mês', 'blue'],
      ['pct', 'Renda comprometida', U.pct(p), p == null ? 'Defina uma renda mensal' : `${k(m.comprometido)} de ${k(m.renda)}`, pTone, bar]
    ].map((c, i) => stat(i, ...c)).join('')}</section>
    ${alertsHtml(db)}${backupNudge(db)}
    <section class="grid charts">
      <article class="card"><h2>Gastos por categoria</h2>${box('c-cat', cat.length, 'Sem despesas neste mês.')}</article>
      <article class="card"><h2>Comprometimento da renda</h2><div class="gauge">${box('c-pct', p != null, 'Cadastre uma renda mensal para ver o indicador.')}${p != null ? `<div class="val"><strong>${U.pct(p)}</strong><small>da renda</small></div>` : ''}</div></article>
      <article class="card"><h2>Evolução financeira (6 meses)</h2>${box('c-evo', hasEvo, 'Sem lançamentos no período.')}</article>
      <article class="card"><h2>Evolução dos investimentos</h2>${box('c-inv', hasInv, 'Nenhum aporte registrado no período.')}</article>
    </section>`;
    const short = v => 'R$ ' + (v / 100).toLocaleString('pt-BR', { notation: 'compact' });
    const money = x => ` ${x.dataset.label || x.label}: ${k(x.raw)}`;
    const y = { ticks: { callback: short }, grid: { color: C.grid } }, xs = { grid: { display: false } };
    Charts.make('c-cat', { type: 'doughnut', data: { labels: cat.map(c => c[0]), datasets: [{ data: cat.map(c => c[1]), backgroundColor: C.palette, borderColor: C.surface, borderWidth: 2 }] },
      options: { cutout: '62%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: x => ` ${x.label}: ${k(x.raw)}` } } } } });
    if (p != null) Charts.make('c-pct', { type: 'doughnut', data: { labels: ['Comprometido', 'Livre'], datasets: [{ data: [Math.min(p, 100), Math.max(100 - p, 0)], backgroundColor: [p >= 100 ? C.red : p >= 70 ? C.amber : C.blue, C.track], borderWidth: 0 }] },
      options: { rotation: -90, circumference: 180, cutout: '74%', plugins: { legend: { display: false }, tooltip: { enabled: false } } } });
    Charts.make('c-evo', { type: 'line', data: { labels: ser.map(s => U.shortMonth(s.ym)), datasets: [
      { label: 'Receitas', data: ser.map(s => s.receitas), borderColor: C.green, backgroundColor: C.green + '22', fill: true, tension: .35 },
      { label: 'Comprometido', data: ser.map(s => s.comprometido), borderColor: C.gray, tension: .35 },
      { label: 'Saldo', data: ser.map(s => s.saldo), borderColor: C.blue, tension: .35 }] },
      options: { interaction: { mode: 'index', intersect: false }, scales: { y, x: xs }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: x => ` ${x.dataset.label}: ${k(x.raw)}` } } } } });
    Charts.make('c-inv', { type: 'bar', data: { labels: inv.map(s => U.shortMonth(s.ym)), datasets: [
      { label: 'Aporte do mês', data: inv.map(s => s.valor), backgroundColor: C.blue, borderRadius: 6 },
      { type: 'line', label: 'Acumulado', data: inv.map(s => s.acumulado), borderColor: C.green, tension: .35 }] },
      options: { scales: { y, x: xs }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: x => ` ${x.dataset.label}: ${k(x.raw)}` } } } } });
  }
};

/* ---------- Renda ---------- */
function incomeForm(inc) {
  const v = inc || { name: '', amount: null, type: 'monthly', start: Store.month, end: null };
  const d = UI.modal(inc ? 'Editar receita' : 'Nova receita', `
    <label>Descrição<input name="name" required maxlength="60" value="${U.esc(v.name)}" placeholder="Ex.: Salário"></label>
    <label>Valor (R$)<input name="amount" required inputmode="decimal" placeholder="0,00" value="${v.amount ? U.fromCents(v.amount) : ''}"></label>
    <label>Tipo<select name="type"><option value="monthly"${v.type === 'monthly' ? ' selected' : ''}>Renda mensal (recorrente)</option><option value="once"${v.type === 'once' ? ' selected' : ''}>Receita extra (pontual)</option></select></label>
    <label><span id="lbStart">Mês de início</span><input type="month" name="start" required pattern="\\d{4}-\\d{2}" placeholder="AAAA-MM" value="${v.start}"></label>
    <label id="lbEnd">Mês de término (opcional)<input type="month" name="end" pattern="\\d{4}-\\d{2}" placeholder="AAAA-MM" value="${v.end || ''}"></label>
    <p class="hint" id="hnt">Para registrar um reajuste, encerre esta renda no mês anterior e cadastre uma nova a partir do mês do reajuste.</p>
    <p class="err" hidden></p>`, {
    onSubmit(f) {
      const fd = new FormData(f), type = fd.get('type');
      const o = { id: inc?.id || U.id(), name: fd.get('name').trim(), amount: U.toCents(fd.get('amount')), type, start: fd.get('start'), end: type === 'monthly' && fd.get('end') ? fd.get('end') : null };
      const er = o.amount === null ? 'Informe um valor válido, ex.: 5.000,00' : Schema.incomeError(o);
      if (er) { const p = f.querySelector('.err'); p.textContent = er[0].toUpperCase() + er.slice(1); p.hidden = false; return false; }
      Store.update(db => { const i = db.incomes.findIndex(x => x.id === o.id); i >= 0 ? db.incomes[i] = o : db.incomes.push(o); });
      UI.toast('Receita salva.');
    }
  });
  const sel = d.querySelector('[name=type]'), sync = () => {
    const once = sel.value === 'once';
    d.querySelector('#lbEnd').hidden = once; d.querySelector('#hnt').hidden = once;
    d.querySelector('#lbStart').textContent = once ? 'Mês da receita' : 'Mês de início';
  };
  sel.onchange = sync; sync();
}

Pages.renda = {
  title: 'Renda',
  render(el) {
    const db = Store.db, ym = Store.month, m = Calc.month(db, ym), k = U.brl;
    const on = new Set(Calc.incomesOf(db, ym).map(i => i.id));
    const rows = [...db.incomes].sort((a, b) => (a.type === b.type ? 0 : a.type === 'monthly' ? -1 : 1) || b.start.localeCompare(a.start));
    const per = i => i.type === 'once' ? U.shortMonth(i.start) : `${U.shortMonth(i.start)} → ${i.end ? U.shortMonth(i.end) : 'sem fim'}`;
    el.innerHTML = `<section class="grid stats">${[
      ['income', 'Renda mensal cadastrada', k(m.renda), 'Base do % comprometido', 'blue'],
      ['up', 'Receitas extras no mês', k(m.receitas - m.renda), 'Pontuais', 'gray'],
      ['income', 'Total de receitas', k(m.receitas), U.monthLabel(ym), 'green']].map((c, i) => stat(i, ...c)).join('')}</section>
    <section class="card"><div class="card-h"><h2>Receitas cadastradas</h2><button class="btn primary" data-act="new">${UI.icon('plus')} Nova receita</button></div>
    ${rows.length ? `<div class="tw"><table><thead><tr><th>Descrição</th><th>Tipo</th><th>Período</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.map(i => `<tr>
      <td><b>${U.esc(i.name)}</b></td><td><span class="badge ${i.type === 'monthly' ? 'blue' : ''}">${i.type === 'monthly' ? 'Mensal' : 'Extra'}</span></td><td>${per(i)}</td><td class="num">${k(i.amount)}</td>
      <td>${on.has(i.id) ? '<span class="badge green">Neste mês</span>' : '<span class="badge">Fora do mês</span>'}</td>
      <td class="act"><button class="icon-btn" data-act="edit" data-id="${i.id}" aria-label="Editar">${UI.icon('edit')}</button><button class="icon-btn" data-act="del" data-id="${i.id}" aria-label="Excluir">${UI.icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty" style="padding:32px">Nenhuma receita cadastrada. Comece pela sua renda mensal.</p>'}</section>`;
    el.onclick = async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const inc = db.incomes.find(i => i.id === b.dataset.id);
      if (b.dataset.act === 'new') incomeForm();
      else if (b.dataset.act === 'edit' && inc) incomeForm(inc);
      else if (b.dataset.act === 'del' && inc && await UI.confirm('Excluir receita', `Excluir "${U.esc(inc.name)}"? Essa ação não pode ser desfeita.`)) {
        Store.update(d => { d.incomes = d.incomes.filter(i => i.id !== inc.id); }); UI.toast('Receita excluída.');
      }
    };
  }
};

/* ---------- Cartões ---------- */
const CARD_COLORS = ['#2563eb', '#059669', '#7c3aed', '#dc2626', '#ea580c', '#0891b2', '#db2777', '#475569', '#ca8a04', '#111827'];
const cardColor = (db, c) => c.color || CARD_COLORS[db.cards.indexOf(c) % CARD_COLORS.length];
const cardChip = (db, id) => { const c = db.cards.find(x => x.id === id); return c ? `<span class="chip"><i style="background:${cardColor(db, c)}"></i>${U.esc(c.name)}</span>` : ''; };
const formErr = (f, er) => { const p = f.querySelector('.err'); p.textContent = er[0].toUpperCase() + er.slice(1); p.hidden = false; return false; };

function cardForm(c) {
  const v = c || { name: '', limit: null, closeDay: '', dueDay: '', invoice: 0 };
  const cur = c ? Calc.cardInvoice(Store.db, c, Cards.info(c).dueYM) : 0;
  const col = c ? cardColor(Store.db, c) : CARD_COLORS[Store.db.cards.length % CARD_COLORS.length];
  const d = UI.modal(c ? 'Editar cartão' : 'Novo cartão', `
    <label>Nome do cartão<input name="name" required maxlength="40" value="${U.esc(v.name)}" placeholder="Ex.: Nubank"></label>
    <label>Limite total (R$)<input name="limit" required inputmode="decimal" placeholder="0,00" value="${v.limit ? U.fromCents(v.limit) : ''}"></label>
    <div class="two-f"><label>Dia de fechamento<input type="number" name="closeDay" required min="1" max="31" value="${v.closeDay}"></label>
    <label>Dia de vencimento<input type="number" name="dueDay" required min="1" max="31" value="${v.dueDay}"></label></div>
    <div class="fld"><span>Cor do cartão</span><div class="swatches">${CARD_COLORS.map(x => `<button type="button" class="sw" data-c="${x}" style="background:${x}" aria-label="Cor ${x}"></button>`).join('')}<input type="color" name="color" value="${col}" aria-label="Outra cor"></div></div>
    <label>Total da fatura atual (R$)<input name="invoice" inputmode="decimal" placeholder="0,00" value="${cur ? U.fromCents(cur) : ''}"></label>
    <p class="hint">Digite o total da fatura, já incluindo parcelas e compras. Parcelamentos vinculados ao cartão não são somados a esse valor. Atualize após o fechamento.</p>
    <p class="err" hidden></p>`, {
    onSubmit(f) {
      const fd = new FormData(f), inv = fd.get('invoice').trim();
      const o = { id: c?.id || U.id(), name: fd.get('name').trim(), limit: U.toCents(fd.get('limit')), closeDay: +fd.get('closeDay'), dueDay: +fd.get('dueDay'), color: fd.get('color'), invoice: inv ? U.toCents(inv) : 0 };
      o.invoices = { ...(c?.invoices || {}) }; const dym = Cards.info(o).dueYM; if (o.invoice) o.invoices[dym] = o.invoice; else delete o.invoices[dym];
      const er = o.limit === null || o.invoice === null ? 'Informe valores válidos, ex.: 1.500,00' : Schema.cardError(o);
      if (er) return formErr(f, er);
      Store.update(db => { const i = db.cards.findIndex(x => x.id === o.id); i >= 0 ? db.cards[i] = o : db.cards.push(o); });
      UI.toast('Cartão salvo.');
    }
  });
  d.addEventListener('click', e => { const b = e.target.closest('.sw'); if (b) d.querySelector('[name=color]').value = b.dataset.c; });
}

Pages.cartoes = {
  title: 'Cartões de crédito',
  render(el) {
    const db = Store.db, k = U.brl, m = Calc.month(db, Store.month);
    const fd = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const when = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;
    const list = db.cards.map(c => {
      const i = Cards.info(c), inv = Calc.cardInvoice(db, c, i.dueYM), renda = Calc.month(db, i.dueYM).renda;
      return { c, i, inv, pct: renda > 0 ? inv / renda * 100 : null };
    });
    const tile = (x, n) => { const { c, i, inv, pct } = x;
      return `<article class="card cc" style="--i:${n};--cc:${cardColor(db, c)}"><div class="cover"><h2>${U.esc(c.name)}</h2><div>
        <button class="icon-btn" data-act="edit" data-id="${c.id}" aria-label="Editar">${UI.icon('edit')}</button><button class="icon-btn" data-act="del" data-id="${c.id}" aria-label="Excluir">${UI.icon('trash')}</button></div></div>
        <span class="muted">Fatura atual · vence em ${fd(i.due)}</span><strong class="big">${k(inv)}</strong>
        <div class="bar"><i style="width:${Math.min(inv / c.limit * 100, 100)}%"></i></div><small class="muted">${U.pct(inv / c.limit * 100)} de ${k(c.limit)} de limite</small>
        <dl class="kv"><dt>Fechamento</dt><dd>${when(i.closeIn)} · ${fd(i.close)}</dd><dt>Vencimento</dt><dd>${when(i.dueIn)} · ${fd(i.due)}</dd><dt>% da renda</dt><dd>${U.pct(pct)}</dd></dl></article>`; };
    el.innerHTML = `<section class="grid stats">${[
      ['card', 'Limite total', k(Calc.sum(db.cards, c => c.limit)), `${db.cards.length} cartão(ões)`, 'blue'],
      ['bill', 'Faturas atuais', k(Calc.sum(list, x => x.inv)), 'Soma das faturas em aberto', 'gray'],
      ['pct', 'Renda comprometida (cartões)', U.pct(m.renda > 0 ? m.cartoes / m.renda * 100 : null), U.monthLabel(Store.month), 'green']].map((c, i) => stat(i, ...c)).join('')}</section>
    <div class="card-h"><h2>Meus cartões</h2><button class="btn primary" data-act="new">${UI.icon('plus')} Novo cartão</button></div>
    ${list.length ? `<section class="grid cc-grid">${list.map(tile).join('')}</section>` : '<div class="card"><p class="empty" style="padding:32px">Nenhum cartão cadastrado.</p></div>'}`;
    el.onclick = async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const c = db.cards.find(x => x.id === b.dataset.id);
      if (b.dataset.act === 'new') cardForm();
      else if (b.dataset.act === 'edit' && c) cardForm(c);
      else if (b.dataset.act === 'del' && c && await UI.confirm('Excluir cartão', `Excluir "${U.esc(c.name)}"? Essa ação não pode ser desfeita.${db.purchases.some(x => x.cardId === c.id) ? ' Parcelamentos vinculados ficarão sem cartão e passarão a contar nas obrigações.' : ''}`)) {
        Store.update(d => { d.cards = d.cards.filter(x => x.id !== c.id); d.purchases.forEach(x => { if (x.cardId === c.id) x.cardId = null; }); d.installments.forEach(x => { if (x.cardId === c.id) x.cardId = null; }); }); UI.toast('Cartão excluído.');
      }
    };
  }
};

/* ---------- Parcelamentos ---------- */
/* Parcelas COM cartão são só acompanhamento (já estão no total da fatura digitado); SEM cartão contam nas obrigações. */
const Inst = {
  split(total, count, each) {
    if (each) return Array(count).fill(each);
    const b = Math.floor(total / count), r = total - b * count; // centavos restantes vão para as primeiras parcelas
    return Array.from({ length: count }, (_, i) => b + (i < r ? 1 : 0));
  },
  /** Gera/atualiza as parcelas de uma compra. Corrige valor e mês de TODAS, mantendo situação de pagamento e histórico. */
  sync(db, pc) {
    const old = db.installments.filter(x => x.purchaseId === pc.id), keep = [];
    Inst.split(pc.total, pc.count, pc.each).forEach((amount, i) => {
      const o = old.find(x => x.number === i + 1);
      keep.push({ id: o ? o.id : U.id(), purchaseId: pc.id, number: i + 1, month: U.addMonth(pc.first.slice(0, 7), i), amount,
        cardId: pc.cardId || null, category: pc.category, paid: o ? o.paid : false, paidAt: o ? o.paidAt : null, history: o ? o.history : [] });
    });
    db.installments = db.installments.filter(x => x.purchaseId !== pc.id).concat(keep);
  },
  /** Marca/desfaz pagamento. Nunca apaga: cada ação entra no histórico da parcela. */
  toggle(id, paid) {
    Store.update(db => {
      const p = db.installments.find(x => x.id === id); if (!p) return;
      const at = new Date().toISOString();
      p.paid = paid; p.paidAt = paid ? at : null; p.history = (p.history || []).concat({ type: paid ? 'paid' : 'undone', at });
    });
    UI.toast(paid ? 'Parcela marcada como paga.' : 'Pagamento desfeito.');
  },
  due(p, pc) { const [y, m] = p.month.split('-').map(Number); return Cards.date(y, m - 1, +pc.first.slice(8)); }
};
const fdate = d => d.toLocaleDateString('pt-BR');
const fdt = iso => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function purchaseForm(pc) {
  const v = pc || { name: '', cardId: null, total: null, each: null, count: '', first: `${Store.month}-01`, category: '' };
  const cats = ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Eletrônicos', 'Outros'];
  UI.modal(pc ? 'Editar parcelamento' : 'Novo parcelamento', `
    <label>Nome da compra<input name="name" required maxlength="60" value="${U.esc(v.name)}" placeholder="Ex.: Celular"></label>
    <label>Cartão<select name="card"><option value="">Sem cartão</option>${Store.db.cards.map(c => `<option value="${c.id}"${c.id === v.cardId ? ' selected' : ''}>${U.esc(c.name)}</option>`).join('')}</select></label>
    <div class="two-f"><label>Valor total (R$)<input name="total" required inputmode="decimal" placeholder="0,00" value="${v.total ? U.fromCents(v.total) : ''}"></label>
    <label>Valor da parcela (R$)<input name="each" inputmode="decimal" placeholder="Automático" value="${v.each ? U.fromCents(v.each) : ''}"></label></div>
    <div class="two-f"><label>Nº de parcelas<input type="number" name="count" required min="1" max="120" value="${v.count}"></label>
    <label>Data da 1ª parcela<input type="date" name="first" required value="${v.first}"></label></div>
    <label>Categoria<input name="category" list="cats" maxlength="30" value="${U.esc(v.category)}" placeholder="Ex.: Eletrônicos"><datalist id="cats">${cats.map(c => `<option value="${c}">`).join('')}</datalist></label>
    <p class="hint">Parcela em branco = total dividido igualmente. Com cartão, serve só para acompanhamento e não soma na fatura. Sem cartão, entra nas obrigações do mês. Ao editar, valores e datas de todas as parcelas são recalculados e os pagamentos são mantidos.</p>
    <p class="err" hidden></p>`, {
    onSubmit(f) {
      const fd = new FormData(f), each = fd.get('each').trim();
      const o = { id: pc?.id || U.id(), name: fd.get('name').trim(), cardId: fd.get('card') || null, total: U.toCents(fd.get('total')), each: each ? U.toCents(each) : null,
        count: +fd.get('count'), first: fd.get('first'), category: fd.get('category').trim() || 'Outros' };
      const blocked = pc && Store.db.installments.some(x => x.purchaseId === o.id && x.paid && x.number > o.count);
      const er = o.total === null || (each && o.each === null) ? 'Informe valores válidos, ex.: 1.200,00'
        : Schema.purchaseError(o) || (blocked ? 'Há parcelas pagas além da nova quantidade de parcelas' : null);
      if (er) return formErr(f, er);
      Store.update(db => { const i = db.purchases.findIndex(x => x.id === o.id); i >= 0 ? db.purchases[i] = o : db.purchases.push(o); Inst.sync(db, o); });
      UI.toast('Parcelamento salvo.');
    }
  });
}

function openParcelas(id) {
  const d = UI.modal('Parcelas', '<div id="pl"></div>'); d.style.width = 'min(640px,calc(100vw - 24px))';
  const draw = () => {
    const db = Store.db, pc = db.purchases.find(x => x.id === id); if (!pc) { d.close(); return; }
    const l = db.installments.filter(x => x.purchaseId === id).sort((a, b) => a.number - b.number);
    const hist = l.flatMap(p => (p.history || []).map(h => ({ ...h, n: p.number }))).sort((a, b) => b.at.localeCompare(a.at));
    U.$('#pl', d).innerHTML = `<p class="card-h"><b>${U.esc(pc.name)}</b><button type="button" class="btn" data-edit>${UI.icon('edit')} Editar parcelamento</button></p>${l.length ? `<p class="muted">Termina em <b>${U.monthLabel(l[l.length - 1].month)}</b> · ${l.filter(x => x.paid).length} de ${l.length} pagas</p>` : ''}<div class="tw"><table><thead><tr><th></th><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th></tr></thead><tbody>${l.map(p =>
      `<tr class="${p.paid ? 'done' : ''}"><td><input type="checkbox" class="chk" data-id="${p.id}" ${p.paid ? 'checked' : ''} aria-label="Marcar como paga"></td><td>${p.number}/${pc.count}</td><td>${fdate(Inst.due(p, pc))}</td><td class="num">${U.brl(p.amount)}</td><td>${p.paid ? `<span class="badge green">Paga em ${fdate(new Date(p.paidAt))}</span>` : '<span class="badge">Pendente</span>'}</td></tr>`).join('')}</tbody></table></div>
      <h2 style="margin:16px 0 8px;font-size:15px">Histórico</h2>${hist.length ? `<ul class="errs">${hist.map(h => `<li>Parcela ${h.n}: ${h.type === 'paid' ? 'paga' : 'pagamento desfeito'} em ${fdt(h.at)}</li>`).join('')}</ul>` : '<p class="muted">Sem movimentações.</p>'}`;
  };
  d.addEventListener('click', e => { if (e.target.closest('[data-edit]')) { const pc = Store.db.purchases.find(x => x.id === id); d.close(); if (pc) purchaseForm(pc); } });
  d.onchange = e => { const c = e.target.closest('.chk'); if (c) { Inst.toggle(c.dataset.id, c.checked); draw(); } };
  draw();
}

let parcFilter = 'mes';
Pages.parcelamentos = {
  title: 'Parcelamentos',
  render(el) {
    const db = Store.db, ym = Store.month, k = U.brl, S = Calc.sum, m = Calc.month(db, ym), f = parcFilter;
    const byId = Object.fromEntries(db.purchases.map(p => [p.id, p])), cardName = id => db.cards.find(c => c.id === id)?.name;
    const info = pc => { const l = db.installments.filter(x => x.purchaseId === pc.id).sort((a, b) => a.number - b.number), paid = l.filter(x => x.paid).length;
      return { pc, paid, n: l.length, rest: S(l.filter(x => !x.paid), x => x.amount), end: l.length ? l[l.length - 1].month : ym, each: l.length ? l[0].amount : 0 }; };
    const plans = db.purchases.map(info), running = plans.filter(x => x.paid < x.n);
    const endBy = Object.fromEntries(plans.map(x => [x.pc.id, x.end]));
    const all = db.installments.filter(p => byId[p.purchaseId]);
    const rows = (f === 'mes' ? all.filter(p => p.month === ym) : f === 'fut' ? all.filter(p => p.month > ym && !p.paid) : all.filter(p => p.paid))
      .sort((a, b) => f === 'pag' ? b.paidAt.localeCompare(a.paidAt) : a.month.localeCompare(b.month) || byId[a.purchaseId].name.localeCompare(byId[b.purchaseId].name));
    const table = rows.length ? `<div class="tw"><table><thead><tr><th></th><th>Compra</th><th>Cartão</th><th>Vencimento</th><th>Termina em</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.map(p => {
      const pc = byId[p.purchaseId], cn = cardName(p.cardId);
      return `<tr class="${p.paid ? 'done' : ''}"><td><input type="checkbox" class="chk" data-id="${p.id}" ${p.paid ? 'checked' : ''} aria-label="Marcar como paga"></td><td><b>${U.esc(pc.name)}</b> <span class="muted">${p.number}/${pc.count}</span></td><td>${cardChip(db, p.cardId) || '—'}</td><td>${fdate(Inst.due(p, pc))}</td><td class="cap">${U.monthLabel(endBy[pc.id])}</td><td class="num">${k(p.amount)}</td><td>${p.paid ? `<span class="badge green">Paga em ${fdate(new Date(p.paidAt))}</span>` : '<span class="badge">Pendente</span>'}</td><td class="act"><button class="icon-btn" data-act="edit" data-id="${pc.id}" aria-label="Editar parcelamento">${UI.icon('edit')}</button></td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="empty" style="padding:32px">Nenhuma parcela neste filtro.</p>';
    const groups = {}; rows.forEach(p => (groups[p.month] = groups[p.month] || []).push(p));
    const boxes = Object.keys(groups).length ? `<section class="grid cc-grid">${Object.keys(groups).sort().map((mm, n) => { const g = groups[mm];
      return `<article class="card mbox" style="--i:${n}"><div class="card-h"><h2 class="cap">${U.monthLabel(mm)}</h2><strong>${k(S(g, p => p.amount))}</strong></div><small class="muted">${g.length} parcela(s)</small>
        <ul class="plist">${g.map(p => { const pc = byId[p.purchaseId]; return `<li><input type="checkbox" class="chk" data-id="${p.id}" aria-label="Marcar como paga"><div><b>${U.esc(pc.name)}</b> <span class="muted">${p.number}/${pc.count}</span><br><small class="muted">${cardChip(db, p.cardId)} vence ${fdate(Inst.due(p, pc))} · termina em ${U.monthLabel(endBy[pc.id])}</small></div><strong>${k(p.amount)}</strong></li>`; }).join('')}</ul></article>`; }).join('')}</section>`
      : '<div class="card"><p class="empty" style="padding:32px">Nenhuma parcela futura.</p></div>';
    
    const list = f === 'and' ? running : plans.filter(x => x.n > 0 && x.paid === x.n);
    const tile = (x, n) => { const { pc } = x, cn = cardName(pc.cardId);
      return `<article class="card cc" style="--i:${n}"><div class="card-h"><h2>${U.esc(pc.name)}</h2><div>
        <button class="icon-btn" data-act="list" data-id="${pc.id}" aria-label="Ver parcelas">${UI.icon('list')}</button><button class="icon-btn" data-act="edit" data-id="${pc.id}" aria-label="Editar">${UI.icon('edit')}</button><button class="icon-btn" data-act="del" data-id="${pc.id}" aria-label="Excluir">${UI.icon('trash')}</button></div></div>
        <span class="muted">${cardChip(db, pc.cardId) ? cardChip(db, pc.cardId) + ' · só acompanhamento' : 'Sem cartão · conta nas obrigações'} · ${U.esc(pc.category)}</span>
        <strong class="big">${k(x.each)}<small> /mês</small></strong>
        <span class="end">${x.n && x.paid === x.n ? 'Finalizado em' : 'Termina em'} <b>${U.monthLabel(x.end)}</b></span>
        <div class="bar"><i style="width:${x.n ? x.paid / x.n * 100 : 0}%"></i></div><small class="muted">${x.paid} de ${x.n} pagas · ${x.n - x.paid} pendentes</small>
        <dl class="kv"><dt>Início</dt><dd>${U.monthLabel(pc.first.slice(0, 7))}</dd><dt>Restante a pagar</dt><dd>${k(x.rest)}</dd><dt>Total da compra</dt><dd>${k(pc.total)}</dd></dl></article>`; };
    el.innerHTML = `<section class="grid stats">${[
      ['cal', 'Parcelas do mês', k(m.parcelas), 'Parcelas que vencem no mês', 'blue'],
      ['bill', 'Pendentes no mês', k(m.parcelasPendentes), 'Ainda não pagas', 'gray'],
      ['layers', 'Em andamento', running.length, 'Parcelamentos ativos', 'green'],
      ['income', 'Restante a pagar', k(S(plans, x => x.rest)), 'Todas as parcelas pendentes', 'gray']].map((c, i) => stat(i, ...c)).join('')}</section>
    <div class="card-h"><div class="seg">${[['mes', 'Do mês'], ['fut', 'Futuras'], ['pag', 'Pagas'], ['and', 'Em andamento'], ['fin', 'Finalizados']].map(([id, l]) => `<button data-f="${id}" class="${id === f ? 'on' : ''}">${l}</button>`).join('')}</div>
      <button class="btn primary" data-act="new">${UI.icon('plus')} Novo parcelamento</button></div>
    <p class="hint">Parcelas com cartão são só acompanhamento: já estão no total da fatura digitado.</p>
    ${f === 'and' || f === 'fin' ? (list.length ? `<section class="grid cc-grid">${list.map(tile).join('')}</section>` : '<div class="card"><p class="empty" style="padding:32px">Nenhum parcelamento neste filtro.</p></div>') : f === 'fut' ? boxes : `<section class="card">${table}</section>`}`;
    el.onclick = async e => {
      const fb = e.target.closest('[data-f]'); if (fb) { parcFilter = fb.dataset.f; return Pages.parcelamentos.render(el); }
      const b = e.target.closest('[data-act]'); if (!b) return;
      const pc = db.purchases.find(x => x.id === b.dataset.id);
      if (b.dataset.act === 'new') purchaseForm();
      else if (b.dataset.act === 'list' && pc) openParcelas(pc.id);
      else if (b.dataset.act === 'edit' && pc) purchaseForm(pc);
      else if (b.dataset.act === 'del' && pc && await UI.confirm('Excluir parcelamento', `Excluir "${U.esc(pc.name)}" e todas as suas parcelas? O histórico de pagamentos dele também será apagado.`)) {
        Store.update(d => { d.purchases = d.purchases.filter(x => x.id !== pc.id); d.installments = d.installments.filter(x => x.purchaseId !== pc.id); }); UI.toast('Parcelamento excluído.');
      }
    };
    el.onchange = e => { const c = e.target.closest('.chk'); if (c) Inst.toggle(c.dataset.id, c.checked); };
  }
};

/* ---------- Contas e despesas ---------- */
/* Despesa paga no cartão = só acompanhamento (já está no total da fatura); as demais contam em "despesas". */
const PAY = { pix: 'Pix / Dinheiro', debit: 'Débito', boleto: 'Boleto', card: 'Cartão de crédito', other: 'Outro' };
const Exp = {
  toggle(id, ym, paid) {
    Store.update(db => {
      const e = db.expenses.find(x => x.id === id); if (!e) return;
      e.paid = e.paid || {}; if (paid) e.paid[ym] = new Date().toISOString(); else delete e.paid[ym];
    });
    UI.toast(paid ? 'Despesa marcada como paga.' : 'Pagamento desfeito.');
  }
};

function alertsHtml(db) {
  const a = Calc.upcoming(db); if (!a.length) return '';
  const when = n => n < 0 ? `Vencida há ${-n} dia(s)` : n === 0 ? 'Vence hoje' : n === 1 ? 'Vence amanhã' : `Vence em ${n} dias`;
  return `<section class="card alerts"><h2>${UI.icon('alert')} Vencimentos próximos</h2><ul>${a.map(x =>
    `<li class="${x.n < 0 ? 'red' : x.n <= 1 ? 'amber' : ''}"><span class="badge">${x.kind}</span><b>${U.esc(x.name)}</b><span class="muted">${fdate(x.date)}</span><em>${when(x.n)}</em><strong>${U.brl(x.amount)}</strong></li>`).join('')}</ul></section>`;
}

function expenseForm(e) {
  const v = e || { name: '', category: '', amount: null, dueDate: `${Store.month}-01`, recurrence: 'none', end: null, payment: 'pix', cardId: null, paid: {} };
  const cats = ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Impostos', 'Outros'];
  const sel = (a, b) => a === b ? ' selected' : '';
  const d = UI.modal(e ? 'Editar despesa' : 'Nova despesa', `
    <label>Nome<input name="name" required maxlength="60" value="${U.esc(v.name)}" placeholder="Ex.: Aluguel"></label>
    <div class="two-f"><label>Valor (R$)<input name="amount" required inputmode="decimal" placeholder="0,00" value="${v.amount ? U.fromCents(v.amount) : ''}"></label>
    <label>Vencimento<input type="date" name="due" required value="${v.dueDate}"></label></div>
    <label>Categoria<input name="category" list="ecats" maxlength="30" value="${U.esc(v.category)}" placeholder="Ex.: Moradia"><datalist id="ecats">${cats.map(c => `<option value="${c}">`).join('')}</datalist></label>
    <div class="two-f"><label>Recorrência<select name="rec"><option value="none"${sel(v.recurrence, 'none')}>Única</option><option value="monthly"${sel(v.recurrence, 'monthly')}>Mensal</option></select></label>
    <label id="lbEnd">Término (opcional)<input type="month" name="end" pattern="\\d{4}-\\d{2}" placeholder="AAAA-MM" value="${v.end || ''}"></label></div>
    <div class="two-f"><label>Forma de pagamento<select name="pay">${Object.entries(PAY).map(([id, l]) => `<option value="${id}"${sel(v.payment, id)}>${l}</option>`).join('')}</select></label>
    <label id="lbCard">Cartão<select name="card">${Store.db.cards.map(c => `<option value="${c.id}"${sel(v.cardId, c.id)}>${U.esc(c.name)}</option>`).join('')}</select></label></div>
    <label>Situação (no mês do vencimento)<select name="status"><option value="0">Pendente</option><option value="1"${v.paid[v.dueDate.slice(0, 7)] ? ' selected' : ''}>Paga</option></select></label>
    <p class="hint">Despesa no cartão é só acompanhamento: já está no total da fatura.</p>
    <p class="err" hidden></p>`, {
    onSubmit(f) {
      const fd = new FormData(f), rec = fd.get('rec'), pay = fd.get('pay'), ym = (fd.get('due') || '').slice(0, 7);
      const o = { id: e?.id || U.id(), name: fd.get('name').trim(), category: fd.get('category').trim() || 'Outros', amount: U.toCents(fd.get('amount')), dueDate: fd.get('due'),
        recurrence: rec, end: rec === 'monthly' && fd.get('end') ? fd.get('end') : null, payment: pay, cardId: pay === 'card' ? fd.get('card') || null : null, paid: rec === 'none' ? {} : { ...(e?.paid || {}) } };
      if (fd.get('status') === '1') o.paid[ym] = o.paid[ym] || (e?.paid || {})[ym] || new Date().toISOString(); else delete o.paid[ym];
      const er = o.amount === null ? 'Informe um valor válido, ex.: 250,00' : Schema.expenseError(o);
      if (er) return formErr(f, er);
      Store.update(db => { const i = db.expenses.findIndex(x => x.id === o.id); i >= 0 ? db.expenses[i] = o : db.expenses.push(o); });
      UI.toast('Despesa salva.');
    }
  });
  const sync = () => { d.querySelector('#lbEnd').hidden = d.querySelector('[name=rec]').value !== 'monthly'; d.querySelector('#lbCard').hidden = d.querySelector('[name=pay]').value !== 'card'; };
  d.addEventListener('change', sync); sync();
}

let expFilter = 'all';
Pages.contas = {
  title: 'Contas e despesas',
  render(el) {
    const db = Store.db, ym = Store.month, k = U.brl, S = Calc.sum, m = Calc.month(db, ym), f = expFilter;
    const cardName = id => db.cards.find(c => c.id === id)?.name;
    const occ = db.expenses.filter(e => Calc.occurs(e, ym)).map(e => ({ e, due: Calc.dueDate(e, ym), paidAt: (e.paid || {})[ym] })).sort((a, b) => a.due - b.due);
    const nc = occ.filter(x => !x.e.cardId), rows = occ.filter(x => f === 'all' || (f === 'paid') === !!x.paidAt);
    const table = rows.length ? `<div class="tw"><table><thead><tr><th></th><th>Despesa</th><th>Categoria</th><th>Pagamento</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.map(({ e, due, paidAt }) =>
      `<tr class="${paidAt ? 'done' : ''}"><td><input type="checkbox" class="chk" data-id="${e.id}" ${paidAt ? 'checked' : ''} aria-label="Marcar como paga"></td>
      <td><b>${U.esc(e.name)}</b>${e.recurrence === 'monthly' ? ' <span class="badge blue">Mensal</span>' : ''}</td><td>${U.esc(e.category)}</td>
      <td>${PAY[e.payment]}${e.cardId ? ' ' + cardChip(db, e.cardId) : ''}</td><td>${fdate(due)}</td><td class="num">${k(e.amount)}</td>
      <td>${paidAt ? `<span class="badge green">Paga em ${fdate(new Date(paidAt))}</span>` : '<span class="badge">Pendente</span>'}</td>
      <td class="act"><button class="icon-btn" data-act="edit" data-id="${e.id}" aria-label="Editar">${UI.icon('edit')}</button><button class="icon-btn" data-act="del" data-id="${e.id}" aria-label="Excluir">${UI.icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty" style="padding:32px">Nenhuma despesa neste filtro.</p>';
    el.innerHTML = `<section class="grid stats">${[
      ['bill', 'Despesas do mês', k(m.despesas), 'Fora do cartão', 'gray'],
      ['cal', 'Pendentes', k(S(nc.filter(x => !x.paidAt), x => x.e.amount)), 'A pagar neste mês', 'blue'],
      ['up', 'Pagas', k(S(nc.filter(x => x.paidAt), x => x.e.amount)), 'Já quitadas no mês', 'green'],
      ['card', 'No cartão', k(S(occ.filter(x => x.e.cardId), x => x.e.amount)), 'Só acompanhamento', 'blue']].map((c, i) => stat(i, ...c)).join('')}</section>
    ${alertsHtml(db)}
    <div class="card-h"><div class="seg">${[['all', 'Todas'], ['pend', 'Pendentes'], ['paid', 'Pagas']].map(([id, l]) => `<button data-f="${id}" class="${id === f ? 'on' : ''}">${l}</button>`).join('')}</div>
      <button class="btn primary" data-act="new">${UI.icon('plus')} Nova despesa</button></div>
    <section class="card">${table}</section>`;
    el.onclick = async ev => {
      const fb = ev.target.closest('[data-f]'); if (fb) { expFilter = fb.dataset.f; return Pages.contas.render(el); }
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const e = db.expenses.find(x => x.id === b.dataset.id);
      if (b.dataset.act === 'new') expenseForm();
      else if (b.dataset.act === 'edit' && e) expenseForm(e);
      else if (b.dataset.act === 'del' && e && await UI.confirm('Excluir despesa', `Excluir "${U.esc(e.name)}"?${e.recurrence === 'monthly' ? ' Todas as ocorrências mensais serão removidas.' : ''} Essa ação não pode ser desfeita.`)) {
        Store.update(d => { d.expenses = d.expenses.filter(x => x.id !== e.id); }); UI.toast('Despesa excluída.');
      }
    };
    el.onchange = ev => { const c = ev.target.closest('.chk'); if (c) Exp.toggle(c.dataset.id, ym, c.checked); };
  }
};

/* ---------- Investimentos ---------- */
/* Aporte é destinação do saldo (receitas − compromissos − investido); nunca entra em "despesas".
 * Rendimento automático = estimativa (ver Calc.yieldOf). */
const pdate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const KINDS = { none: 'Sem rendimento automático', cdi: '% do CDI', pre: 'Prefixado (% a.a.)', ipca: 'IPCA + taxa (% a.a.)' };
const PRESETS = { 'CDB': { kind: 'cdi' }, 'LCI': { kind: 'cdi', exempt: true }, 'LCA': { kind: 'cdi', exempt: true }, 'Tesouro Selic': { kind: 'cdi', rate: 100 }, 'Tesouro Prefixado': { kind: 'pre' }, 'Tesouro IPCA+': { kind: 'ipca' } };
const fnum = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const rateLabel = v => v.kind === 'cdi' ? `${fnum(v.rate)}% do CDI` : v.kind === 'pre' ? `${fnum(v.rate)}% a.a.` : `IPCA + ${fnum(v.rate)}%`;

function investForm(i) {
  const v = i || { amount: null, date: U.ym() === Store.month ? new Date().toLocaleDateString('sv-SE') : `${Store.month}-01`, type: '', description: '', kind: 'none', rate: null, exempt: false };
  const kind = v.kind || 'none';
  const d = UI.modal(i ? 'Editar aporte' : 'Novo aporte', `
    <div class="two-f"><label>Valor investido (R$)<input name="amount" required inputmode="decimal" placeholder="0,00" value="${v.amount ? U.fromCents(v.amount) : ''}"></label>
    <label>Data do aporte<input type="date" name="date" required value="${v.date}"></label></div>
    <label>Tipo de investimento<input name="type" list="itypes" required maxlength="30" value="${U.esc(v.type)}" placeholder="Ex.: CDB, LCI, Tesouro Selic"><datalist id="itypes">${[...Object.keys(PRESETS), 'Reserva de emergência', 'Ações', 'FIIs', 'Fundos', 'Cripto', 'Previdência', 'Outros'].map(t => `<option value="${t}">`).join('')}</datalist></label>
    <div class="two-f"><label>Rentabilidade<select name="kind">${Object.entries(KINDS).map(([id, l]) => `<option value="${id}"${id === kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label id="lbRate"><span id="rateLb"></span><input name="rate" inputmode="decimal" placeholder="Ex.: 110" value="${v.rate ?? ''}"></label></div>
    <label class="ck" id="lbEx"><input type="checkbox" name="exempt"${v.exempt ? ' checked' : ''}> Isento de IR (LCI/LCA)</label>
    <label>Descrição (opcional)<input name="desc" maxlength="80" value="${U.esc(v.description)}"></label>
    <p class="hint">Com rentabilidade, os juros são calculados dia a dia desde o aporte (estimativa, líquida de IR). Sem rentabilidade, vale só o valor aportado. O aporte não conta como despesa.</p><p class="err" hidden></p>`, {
    onSubmit(f) {
      const fd = new FormData(f), k = fd.get('kind'), rate = k === 'none' ? null : parseFloat(fd.get('rate').trim().replace(',', '.'));
      const o = { id: i?.id || U.id(), amount: U.toCents(fd.get('amount')), date: fd.get('date'), type: fd.get('type').trim(), description: fd.get('desc').trim(), kind: k, rate, exempt: k !== 'none' && !!fd.get('exempt') };
      const er = o.amount === null ? 'Informe um valor válido, ex.: 500,00' : k !== 'none' && !(rate >= 0) ? 'Informe a taxa de rentabilidade, ex.: 110' : Schema.investmentError(o);
      if (er) return formErr(f, er);
      Store.update(db => { const x = db.investments.findIndex(r => r.id === o.id); x >= 0 ? db.investments[x] = o : db.investments.push(o); });
      UI.toast('Aporte salvo.'); Rates.sync();
    }
  });
  const sync = () => {
    const k = d.querySelector('[name=kind]').value;
    d.querySelector('#lbRate').hidden = d.querySelector('#lbEx').hidden = k === 'none';
    d.querySelector('#rateLb').textContent = { cdi: '% do CDI (ex.: 110)', pre: 'Taxa ao ano (%)', ipca: 'Taxa acima do IPCA (% a.a.)' }[k] || '';
  };
  d.addEventListener('change', sync);
  d.querySelector('[name=type]').addEventListener('input', e => {
    const p = PRESETS[e.target.value]; if (!p) return;
    d.querySelector('[name=kind]').value = p.kind; if (p.rate) d.querySelector('[name=rate]').value = p.rate; d.querySelector('[name=exempt]').checked = !!p.exempt; sync();
  });
  sync();
}

Pages.investimentos = {
  title: 'Investimentos',
  render(el) {
    const db = Store.db, ym = Store.month, k = U.brl, S = Calc.sum, m = Calc.month(db, ym), C = Charts.colors(), today = new Date().toLocaleDateString('sv-SE');
    const ser = Calc.investSeries(db, ym, 12), has = ser.some(s => s.valor || s.acumulado);
    const month = db.investments.filter(v => Calc.inMonth(v.date, ym)).sort((a, b) => b.date.localeCompare(a.date));
    const byM = {}; db.investments.forEach(v => { const x = byM[v.date.slice(0, 7)] || (byM[v.date.slice(0, 7)] = { n: 0, t: 0 }); x.n++; x.t += v.amount; });
    let acc = 0; const hist = Object.keys(byM).sort().map(mm => { acc += byM[mm].t; return { mm, ...byM[mm], acc }; }).reverse();
    const pf = db.investments.filter(v => v.date <= today).map(v => ({ v, ...Calc.yieldOf(v, db.settings.cdiAnnual, today) }));
    const rated = pf.filter(x => (x.v.kind || 'none') !== 'none').sort((a, b) => b.v.date.localeCompare(a.v.date));
    const tot = S(pf, x => x.v.amount), rend = S(pf, x => x.net), last = Rates.lastDay(), needRef = rated.some(x => x.v.kind === 'cdi') && !last;
    const info = window.claude ? 'Nesta página o CDI não é atualizado sozinho: informe o CDI anual de referência e atualize de tempos em tempos.' : Rates.status === 'loading' ? 'Atualizando taxas…' : last ? `CDI atualizado até ${fdate(pdate(last))} (Banco Central)`
      : db.settings.cdiAnnual ? 'Sem dados do Banco Central: usando o CDI de referência informado.' : 'Sem dados do Banco Central: conecte à internet ou informe o CDI de referência.';
    const carteira = rated.length ? `<article class="card"><div class="card-h"><h2>Carteira e rendimentos</h2>${window.claude ? '' : '<button class="btn" data-act="rates">Atualizar taxas</button>'}</div>
      <p class="hint">${info}${Rates.data.ipca12 != null ? ` · IPCA 12 meses: ${fnum(Rates.data.ipca12)}%` : ''}</p>
      ${needRef ? `<label class="inline">CDI anual de referência (%)<input id="cdiRef" inputmode="decimal" placeholder="Ex.: 12" value="${db.settings.cdiAnnual ?? ''}"></label>` : ''}
      <div class="tw"><table><thead><tr><th>Investimento</th><th>Rentabilidade</th><th>Aporte em</th><th class="num">Aportado</th><th class="num">Rendimento</th><th class="num">Valor atual</th></tr></thead><tbody>${rated.map(({ v, net, ok }) =>
        `<tr><td><b>${U.esc(v.type)}</b>${v.description ? `<br><span class="muted">${U.esc(v.description)}</span>` : ''}</td><td>${rateLabel(v)}${v.exempt ? ' <span class="badge green">Isento</span>' : ''}</td><td>${fdate(pdate(v.date))}</td><td class="num">${k(v.amount)}</td><td class="num">${ok ? k(net) : '<span class="muted">Sem taxa</span>'}</td><td class="num">${ok ? k(v.amount + net) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Estimativa: IR regressivo (LCI/LCA isentos), sem IOF e sem considerar feriados. Confira o valor exato no seu banco ou corretora.</p></article>` : '';
    el.innerHTML = `<section class="grid stats">${[
      ['trend', 'Investido no mês', k(m.investido), `${month.length} aporte(s)${m.renda > 0 ? ' · ' + U.pct(m.investido / m.renda * 100) + ' da renda' : ''}`, 'blue'],
      ['layers', 'Total aportado', k(tot), 'Todos os aportes até hoje', 'gray'],
      ['up', 'Rendimento estimado', k(rend), 'Líquido de IR, até hoje', 'green'],
      ['income', 'Patrimônio estimado', k(tot + rend), 'Aportes + rendimento', 'blue']].map((c, i) => stat(i, ...c)).join('')}</section>
    <article class="card"><h2>Evolução dos aportes (12 meses)</h2>${box('c-inv2', has, 'Nenhum aporte registrado no período.')}</article>
    ${carteira}
    <section class="grid two">
      <article class="card"><div class="card-h"><h2>Aportes do mês</h2><button class="btn primary" data-act="new">${UI.icon('plus')} Novo aporte</button></div>
      ${month.length ? `<div class="tw"><table><thead><tr><th>Data</th><th>Tipo</th><th class="num">Valor</th><th></th></tr></thead><tbody>${month.map(v => `<tr><td>${fdate(pdate(v.date))}</td><td><b>${U.esc(v.type)}</b>${v.description ? `<br><span class="muted">${U.esc(v.description)}</span>` : ''}</td><td class="num">${k(v.amount)}</td>
        <td class="act"><button class="icon-btn" data-act="edit" data-id="${v.id}" aria-label="Editar">${UI.icon('edit')}</button><button class="icon-btn" data-act="del" data-id="${v.id}" aria-label="Excluir">${UI.icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty" style="padding:32px">Nenhum aporte neste mês.</p>'}</article>
      <article class="card"><h2>Histórico mensal</h2>${hist.length ? `<div class="tw"><table><thead><tr><th>Mês</th><th>Aportes</th><th class="num">Total</th><th class="num">Acumulado</th></tr></thead><tbody>${hist.map(h => `<tr><td>${U.shortMonth(h.mm)}</td><td>${h.n}</td><td class="num">${k(h.t)}</td><td class="num">${k(h.acc)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty" style="padding:32px">Sem histórico ainda.</p>'}</article>
    </section>`;
    const y = { ticks: { callback: v => 'R$ ' + (v / 100).toLocaleString('pt-BR', { notation: 'compact' }) }, grid: { color: C.grid } };
    Charts.make('c-inv2', { type: 'bar', data: { labels: ser.map(s => U.shortMonth(s.ym)), datasets: [
      { label: 'Aporte do mês', data: ser.map(s => s.valor), backgroundColor: C.blue, borderRadius: 6 },
      { type: 'line', label: 'Acumulado', data: ser.map(s => s.acumulado), borderColor: C.green, tension: .35 }] },
      options: { scales: { y, x: { grid: { display: false } } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: x => ` ${x.dataset.label}: ${k(x.raw)}` } } } } });
    el.onclick = async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const v = db.investments.find(x => x.id === b.dataset.id);
      if (b.dataset.act === 'new') investForm();
      else if (b.dataset.act === 'edit' && v) investForm(v);
      else if (b.dataset.act === 'rates') {
        Rates.data.fetchedDay = null; UI.toast('Atualizando taxas…');
        Rates.refresh(Calc.earliestCdi(db)).then(ok => ok ? (Store.emit(), UI.toast('Taxas atualizadas.')) : UI.toast('Não foi possível acessar o Banco Central.', 'error'));
      } else if (b.dataset.act === 'del' && v && await UI.confirm('Excluir aporte', `Excluir o aporte de ${k(v.amount)} (${U.esc(v.type)})? Essa ação não pode ser desfeita.`)) {
        Store.update(d => { d.investments = d.investments.filter(x => x.id !== v.id); }); UI.toast('Aporte excluído.');
      }
    };
    el.onchange = ev => {
      if (ev.target.id !== 'cdiRef') return;
      const n = parseFloat(ev.target.value.replace(',', '.'));
      Store.update(d => { d.settings.cdiAnnual = n > 0 ? n : null; });
    };
  }
};

/* ---------- Relatórios ---------- */
function backupNudge(db) {
  const has = db.incomes.length + db.cards.length + db.purchases.length + db.expenses.length + db.investments.length > 0;
  const old = !db.settings.lastBackup || Date.now() - Date.parse(db.settings.lastBackup) > 30 * 864e5;
  return has && old ? `<section class="card alerts"><ul><li class="amber"><span class="badge">Backup</span><b>Faça um backup dos seus dados</b><em><a href="#/dados">Exportar agora</a></em></li></ul></section>` : '';
}

let repYear = null;
Pages.relatorios = {
  title: 'Relatórios',
  render(el) {
    const db = Store.db, ym = Store.month, y = repYear ?? +ym.slice(0, 4), k = U.brl, S = Calc.sum, C = Charts.colors(), today = new Date().toLocaleDateString('sv-SE');
    const yr = Calc.year(db, y), tot = key => S(yr, r => r[key]), months = yr.map(r => U.shortMonth(r.ym).split('/')[0]), own = r => r.obrigacoes - r.cartoes;
    const cat = Calc.byCategoryYear(db, y), proj = Calc.projection(db, ym, 12), pctT = tot('renda') > 0 ? tot('comprometido') / tot('renda') * 100 : null;
    const byType = {}; db.investments.filter(v => v.date <= today).map(v => ({ v, ...Calc.yieldOf(v, db.settings.cdiAnnual, today) })).forEach(x => { byType[x.v.type] = (byType[x.v.type] || 0) + x.v.amount + x.net; });
    const types = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    const hasFlow = yr.some(r => r.receitas || r.comprometido || r.investido), hasProj = proj.some(p => p.card || p.own);
    el.innerHTML = `<div class="card-h noprint"><div class="month-nav"><button class="icon-btn" data-y="-1" aria-label="Ano anterior">‹</button><span>${y}</span><button class="icon-btn" data-y="1" aria-label="Próximo ano">›</button></div>
      <div class="row" style="margin:0"><button class="btn" data-csv>${UI.icon('dl')} Exportar CSV</button><button class="btn" data-print>Imprimir / PDF</button></div></div>
    <section class="grid stats">${[
      ['up', `Receitas em ${y}`, k(tot('receitas')), 'Recorrentes + extras', 'green'],
      ['bill', 'Comprometido no ano', k(tot('comprometido')), `${U.pct(pctT)} da renda mensal`, 'gray'],
      ['trend', 'Investido no ano', k(tot('investido')), 'Aportes do ano', 'blue'],
      ['income', 'Saldo do ano', k(tot('saldo')), 'Após compromissos e aportes', tot('saldo') < 0 ? 'red' : 'green']].map((c, i) => stat(i, ...c)).join('')}</section>
    <section class="card"><h2>Resumo mensal de ${y}</h2><div class="tw"><table><thead><tr><th>Mês</th><th class="num">Receitas</th><th class="num">Despesas</th><th class="num">Cartões</th><th class="num">Parcelas (fora do cartão)</th><th class="num">Investido</th><th class="num">Saldo</th><th class="num">% renda</th></tr></thead>
      <tbody>${yr.map(r => `<tr><td>${U.shortMonth(r.ym)}</td><td class="num">${k(r.receitas)}</td><td class="num">${k(r.despesas)}</td><td class="num">${k(r.cartoes)}</td><td class="num">${k(own(r))}</td><td class="num">${k(r.investido)}</td><td class="num">${k(r.saldo)}</td><td class="num">${U.pct(r.pct)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td><b>Total</b></td><td class="num">${k(tot('receitas'))}</td><td class="num">${k(tot('despesas'))}</td><td class="num">${k(tot('cartoes'))}</td><td class="num">${k(S(yr, own))}</td><td class="num">${k(tot('investido'))}</td><td class="num">${k(tot('saldo'))}</td><td class="num">${U.pct(pctT)}</td></tr></tfoot></table></div>
      <p class="hint">Cartões: usa o total de fatura digitado para cada mês de vencimento (o histórico é guardado a cada atualização da fatura).</p></section>
    <section class="grid charts">
      <article class="card"><h2>Fluxo mensal</h2>${box('r-fluxo', hasFlow, 'Sem lançamentos neste ano.')}</article>
      <article class="card"><h2>% da renda comprometida</h2>${box('r-pct', yr.some(r => r.pct != null), 'Cadastre uma renda mensal.')}</article>
      <article class="card"><h2>Gastos por categoria no ano</h2>${box('r-cat', cat.length, 'Sem gastos categorizados neste ano.')}</article>
      <article class="card"><h2>Projeção de parcelas pendentes (12 meses)</h2>${box('r-proj', hasProj, 'Nenhuma parcela pendente nos próximos meses.')}</article>
      <article class="card"><h2>Patrimônio por tipo de investimento</h2>${box('r-cart', types.length, 'Nenhum investimento registrado.')}</article>
    </section>`;
    const short = v => 'R$ ' + (v / 100).toLocaleString('pt-BR', { notation: 'compact' }), ys = { ticks: { callback: short }, grid: { color: C.grid } }, xs = { grid: { display: false } };
    const tip = x => ` ${x.dataset.label}: ${k(x.raw)}`, pie = x => ` ${x.label}: ${k(x.raw)}`;
    Charts.make('r-fluxo', { type: 'bar', data: { labels: months, datasets: [
      { label: 'Receitas', data: yr.map(r => r.receitas), backgroundColor: C.green, borderRadius: 4 },
      { label: 'Comprometido', data: yr.map(r => r.comprometido), backgroundColor: C.gray, borderRadius: 4 },
      { label: 'Investido', data: yr.map(r => r.investido), backgroundColor: C.blue, borderRadius: 4 },
      { type: 'line', label: 'Saldo', data: yr.map(r => r.saldo), borderColor: C.text, tension: .3, pointRadius: 3 }] },
      options: { scales: { y: ys, x: xs }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: tip } } } } });
    Charts.make('r-pct', { type: 'line', data: { labels: months, datasets: [{ label: '% da renda comprometida', data: yr.map(r => r.pct == null ? null : +r.pct.toFixed(1)), borderColor: C.blue, backgroundColor: C.blue + '22', fill: true, tension: .35, spanGaps: true }] },
      options: { scales: { y: { beginAtZero: true, ticks: { callback: v => v + '%' }, grid: { color: C.grid } }, x: xs }, plugins: { legend: { display: false } } } });
    Charts.make('r-cat', { type: 'bar', data: { labels: cat.map(c => c[0]), datasets: [{ label: 'Gasto', data: cat.map(c => c[1]), backgroundColor: C.blue, borderRadius: 4 }] },
      options: { indexAxis: 'y', scales: { x: ys, y: { grid: { display: false } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => ' ' + k(x.raw) } } } } });
    Charts.make('r-proj', { type: 'bar', data: { labels: proj.map(p => U.shortMonth(p.ym)), datasets: [
      { label: 'Parcelas no cartão (acompanhamento)', data: proj.map(p => p.card), backgroundColor: C.gray, borderRadius: 4 },
      { label: 'Parcelas fora do cartão', data: proj.map(p => p.own), backgroundColor: C.blue, borderRadius: 4 }] },
      options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ...ys } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: tip } } } } });
    Charts.make('r-cart', { type: 'doughnut', data: { labels: types.map(t => t[0]), datasets: [{ data: types.map(t => t[1]), backgroundColor: C.palette, borderColor: C.surface, borderWidth: 2 }] },
      options: { cutout: '62%', plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: pie } } } } });
    el.onclick = ev => {
      const yb = ev.target.closest('[data-y]'); if (yb) { repYear = y + +yb.dataset.y; Charts.destroy(); return Pages.relatorios.render(el); }
      if (ev.target.closest('[data-print]')) { if (window.claude) UI.toast('Para salvar em PDF, use Exportar → PDF no menu da página.'); else window.print(); }
      if (ev.target.closest('[data-csv]')) {
        const num = c => (c / 100).toFixed(2).replace('.', ',');
        const lines = [['Mês', 'Receitas', 'Despesas', 'Cartões', 'Parcelas (fora do cartão)', 'Investido', 'Saldo', '% da renda comprometida'],
          ...yr.map(r => [r.ym, num(r.receitas), num(r.despesas), num(r.cartoes), num(own(r)), num(r.investido), num(r.saldo), r.pct == null ? '' : r.pct.toFixed(1).replace('.', ',')])];
        saveFile(`relatorio-${y}.csv`, '\ufeff' + lines.map(l => l.join(';')).join('\r\n'), 'text/csv;charset=utf-8');
      }
    };
  }
};

/* ---------- Dados e backup ---------- */
Pages.dados = {
  title: 'Dados e backup',
  render(el) {
    const db = Store.db;
    el.innerHTML = `<section class="grid two">
    <article class="card"><h2>Backup</h2><p class="muted">Exporte todos os dados em JSON ou restaure um backup. A importação é validada antes de substituir os dados atuais.</p>
      <div class="row"><button class="btn primary" data-a="exp">${UI.icon('dl')} Exportar JSON</button><button class="btn" data-a="imp">${UI.icon('ul')} Importar JSON</button><input type="file" id="file" accept=".json,application/json" hidden></div></article>
    <article class="card"><h2>Armazenamento</h2><dl class="kv"><dt>Local</dt><dd>${Store.memoryOnly ? 'Somente memória (não salva)' : Store.adapter.name}</dd><dt>Versão do esquema</dt><dd>${db.schemaVersion}</dd><dt>Última alteração</dt><dd>${db.updatedAt ? new Date(db.updatedAt).toLocaleString('pt-BR') : '—'}</dd><dt>Receitas</dt><dd>${db.incomes.length}</dd><dt>Último backup</dt><dd>${db.settings.lastBackup ? new Date(db.settings.lastBackup).toLocaleString('pt-BR') : 'Nunca'}</dd></dl></article>
    <article class="card danger-zone"><h2>Zona de perigo</h2><p class="muted">Apaga todos os dados deste navegador. Uma cópia de segurança do estado atual fica guardada localmente.</p><div class="row"><button class="btn danger" data-a="rst">${UI.icon('trash')} Apagar todos os dados</button></div></article></section>`;
    el.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'exp') {
        const ok = await saveFile(`meu-financeiro-${new Date().toISOString().slice(0, 10)}.json`, Store.exportJSON(), 'application/json');
        if (ok) { UI.toast('Backup exportado.'); Store.update(d => { d.settings.lastBackup = new Date().toISOString(); }); }
      } else if (a === 'imp') U.$('#file', el).click();
      else if (a === 'rst' && await UI.confirm('Apagar todos os dados', Store.adapter.cloud ? 'Todos os dados serão apagados da nuvem e de todos os seus dispositivos. Deseja continuar?' : 'Todos os dados serão apagados deste navegador. Deseja continuar?', 'Apagar tudo')) { Store.reset(); UI.toast('Dados apagados.'); }
    };
    U.$('#file', el).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const text = await f.text(); e.target.value = '';
      if (!await UI.confirm('Importar backup', 'Os dados atuais serão substituídos. Uma cópia do estado atual será guardada no navegador.', 'Importar', 'primary')) return;
      const r = await Store.importJSON(text);
      if (r.ok) { Theme.init(); Rates.sync(); UI.toast('Backup importado.'); }
      else UI.modal('Importação recusada', '<p>Nenhum dado foi alterado:</p><ul class="errs">' + r.errors.slice(0, 10).map(x => `<li>${U.esc(x)}</li>`).join('') + '</ul>');
    };
  }
};

/* ---------- Páginas das próximas etapas ---------- */
const soon = (title, etapa, icon, desc) => ({ title, render(el) {
  el.innerHTML = `<div class="card empty-state">${UI.icon(icon)}<h2>${title}</h2><p>${desc}</p><span class="badge blue">Etapa ${etapa}</span></div>`; } });

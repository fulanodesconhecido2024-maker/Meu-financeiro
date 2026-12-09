/* Bootstrap, navegação por hash (funciona em file://) e renderização. */
const ROUTES = [['dashboard', 'Dashboard', 'dash'], ['renda', 'Renda', 'income'], ['cartoes', 'Cartões', 'card'], ['parcelamentos', 'Parcelamentos', 'layers'],
  ['contas', 'Contas e despesas', 'bill'], ['investimentos', 'Investimentos', 'trend'], ['relatorios', 'Relatórios', 'chart'], ['dados', 'Dados e backup', 'gear']];

function currentRoute() { const id = location.hash.slice(2); return ROUTES.some(r => r[0] === id) ? id : 'dashboard'; }

function render() {
  Charts.destroy();
  const id = currentRoute(), page = Pages[id];
  U.$('#pageTitle').textContent = page.title;
  U.$('#monthLabel').textContent = U.monthLabel(Store.month);
  U.$('#monthNav').hidden = id === 'dados';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.id === id));
  document.body.classList.remove('nav-open');
  page.render(U.$('#view'));
}

(async function boot() {
  U.$('#view').innerHTML = '<p class="empty">Carregando seus dados…</p>';
  Store.adapter = await Cloud.pick();
  await Store.init();
  if (Store.adapter.cloud) Store.adapter.onRemote = t => Store.replaceFromRemote(t);
  U.$('#nav').innerHTML = ROUTES.map(([id, label, ic]) => `<a href="#/${id}" data-id="${id}">${UI.icon(ic)}<span>${label}</span></a>`).join('');
  U.$('#menuBtn').innerHTML = UI.icon('menu');
  Theme.init();
  Rates.load();
  U.$('#themeBtn').onclick = () => Theme.toggle();
  U.$('#prevM').onclick = () => Store.setMonth(U.addMonth(Store.month, -1));
  U.$('#nextM').onclick = () => Store.setMonth(U.addMonth(Store.month, 1));
  U.$('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  U.$('#scrim').onclick = () => document.body.classList.remove('nav-open');
  Store.subscribe(render);
  window.addEventListener('hashchange', render);
  render();
  Rates.sync();
  if (Store.warn) UI.toast(Store.warn, 'error');
})();

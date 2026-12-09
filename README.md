# Meu Financeiro — Etapas 1 a 5

Abra `index.html` no navegador (duplo clique). Os gráficos usam Chart.js via CDN; para uso offline, salve `chart.umd.min.js` em `vendor/`.

## Arquivos
- `js/utils.js` formatação, datas e conversão de dinheiro (centavos)
- `js/storage.js` adaptador de armazenamento, esquema/validação/migrações e Store (estado + salvamento automático)
- `js/calculations.js` indicadores (regra anti-duplicidade documentada no topo)
- `js/ui.js` ícones, tema, toasts, modais, gráficos
- `js/pages.js` Dashboard, Renda, Dados e backup, páginas futuras
- `js/app.js` navegação e inicialização

## Modelo de dados (schemaVersion 2)
`incomes`, `cards`, `purchases`, `installments`, `expenses`, `investments`, `settings`. Valores em centavos; meses como `AAAA-MM`.
Receita: `{id, name, amount, type: 'monthly'|'once', start, end|null}`.

## Evoluir sem perder dados
Ao mudar o formato, aumente `SCHEMA_VERSION` e adicione `Schema.migrations[versãoAntiga]`. Cópias de segurança ficam em `mf:backup-*` (localStorage).

## Cartões (Etapa 2)
Cartão: `{id, name, limit, closeDay, dueDay, invoice}`. A fatura atual é a que tem o próximo vencimento. Total da fatura = `invoice`, digitado pelo usuário. Parcelamentos/despesas com `cardId` são só acompanhamento e não somam na fatura nem nas contas.

## Parcelamentos (Etapa 3)
`purchases` (compra: total, parcela, quantidade, 1ª data, cartão) gera `installments` (parcelas). Marcar/desfazer pagamento grava `paidAt` e um evento em `history`, sem apagar nada. Editar uma compra recalcula valor e data de todas as parcelas, mantendo situação de pagamento e histórico. Sem cartão = entra nas obrigações do mês; com cartão = só acompanhamento. O esquema v1 migra sozinho para v2 (cópia em `mf:backup-pre-migration`).

## Contas, alertas e investimentos (Etapa 4)
`expenses`: única ou mensal; situação por mês em `paid {'AAAA-MM': data}`. Despesa paga no cartão é só acompanhamento (já está na fatura). `investments`: aportes, tratados como destinação do saldo, nunca como despesa. `Calc.upcoming` gera os alertas (contas e parcelas sem cartão pendentes, faturas próximas).

## Rendimentos e relatórios (Etapa 5)
Aportes aceitam `kind` (`none`, `cdi`, `pre`, `ipca`), `rate` e `exempt`. `js/rates.js` busca o CDI diário (série 12) e o IPCA 12 meses (série 13522) na API pública do Banco Central e guarda em cache (`mf:rates`); `Calc.yieldOf` estima o rendimento líquido (IR regressivo). Sem internet, usa o cache ou `settings.cdiAnnual`. Cartões guardam o total da fatura por mês de vencimento em `invoices`. Relatórios: resumo anual, 5 gráficos, CSV e impressão. Backup: `settings.lastBackup` e lembrete no Dashboard após 30 dias.

## Ajustes de interface
Cartões têm `color` (hex) usada na capa e em chips nas outras telas (cartões antigos recebem cor automática até serem editados). Em Parcelamentos > Futuras, as parcelas ficam agrupadas em um quadrado por mês; mês e ano de término aparecem em todas as visões.

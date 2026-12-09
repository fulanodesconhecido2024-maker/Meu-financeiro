"""Gera a versão de arquivo único para publicar no claude.ai: python3 build-hosted.py -> ../meu-financeiro-app.html"""
import re, pathlib, sys
root = pathlib.Path(__file__).resolve().parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'css/style.css').read_text(encoding='utf-8')
safe = ''':root{box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
html{scroll-padding-top:env(safe-area-inset-top,0px)}
.topbar{top:env(safe-area-inset-top,0px)}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:10;background:var(--bg)}'''
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n' + safe + '\n</style>')
html = re.sub(r'<script>window\.Chart\|\|document\.write.*?</script>\n?', '', html)
if '--local' in sys.argv:  # versão para compartilhar: dados só no navegador, sem nuvem
    html = html.replace('<script src="js/utils.js"></script>', '<script>window.MF_LOCAL_ONLY=true</script>\n<script src="js/utils.js"></script>')
html = re.sub(r'<script src="(js/[^"]+)"></script>', lambda m: '<script>\n' + (root / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script') + '\n</script>', html)
html = html.replace('width=device-width, initial-scale=1', 'width=device-width, initial-scale=1, viewport-fit=cover')
html = html.replace('<title>Meu Financeiro</title>', '<title>Meu Financeiro</title>\n<meta name="claude:search" content="Personal finance dashboard for tracking monthly income, credit cards and invoices, installment purchases, bills with due-date alerts and investments with CDI-based interest estimates. Charts, yearly reports, dark and light themes. Works like a budget tracker or expense manager.">')
html = re.sub(r'Excluir "\$\{(U\.esc\([^)]*\))\}"', r'Excluir “${\1}”', html)
out = root.parent / ('meu-financeiro-compartilhar.html' if '--local' in sys.argv else 'meu-financeiro-app.html')
out.write_text(html, encoding='utf-8')
print(out, len(html), 'bytes')

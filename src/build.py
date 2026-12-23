"""Builds the two pages from src/shell.html, the strategy guide, the sitemap and the service worker.
   usage: python3 src/build.py <version> [site address]"""
import re, sys, json, subprocess
from pathlib import Path
root=Path(__file__).resolve().parent.parent; ver=sys.argv[1]
URL=sys.argv[2] if len(sys.argv)>2 else 'https://xyoutube70-ai.github.io/ai-studio-bot/'
OG='https://raw.githubusercontent.com/xyoutube70-ai/ai-studio-bot/sayt/og.jpg'
shell=(root/'src/shell.html').read_text()
def page(app,base):
    other='trader' if app=='site' else 'site'
    s=re.sub(r'\{\{#'+other+r'\}\}.*?\{\{/'+other+r'\}\}\n?','',shell,flags=re.S)
    s=re.sub(r'\{\{[#/]'+app+r'\}\}\n?','',s)
    for k,v in {'APP':app,'R':base,'V':ver,'URL':URL,'OG':OG,'I':'t-' if app=='trader' else ''}.items(): s=s.replace('{{'+k+'}}',v)
    assert '{{' not in s, re.findall(r'\{\{[^}]*\}\}',s)[:3]
    return s
(root/'index.html').write_text(page('site',''))
(root/'trader').mkdir(exist_ok=True); (root/'trader/index.html').write_text(page('trader','../'))
subprocess.run(['node',str(root/'src/guide.cjs'),ver,URL,OG],check=True)
(root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{URL}{p}</loc></url>\n' for p in ['','strategiyalar/','trader/'])+'</urlset>\n')
(root/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {URL}sitemap.xml\n')
sw=root/'sw.js'; t=sw.read_text()
t=re.sub(r"const V='[^']*';","const V='"+ver+"';",t); sw.write_text(t)
print('built',ver,URL)

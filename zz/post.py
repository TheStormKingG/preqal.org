import re,os,base64,shutil,glob,urllib.parse,sys
D=os.path.abspath(sys.argv[1])+'/'; P=os.path.abspath('public')+'/'
css=[f for f in os.listdir(D) if f.endswith('.css')]
c=open(D+css[0]).read()
def face(m):
    b=m.group(0)
    f=re.search(r'url\(\.?/?(rubik-latin-\d+-normal\.woff2)\)',b)
    if not f: return ''
    d=base64.b64encode(open(D+f[1],'rb').read()).decode()
    return re.sub(r'src:[^;}]*',f'src:url(data:font/woff2;base64,{d}) format("woff2")',b)
c=re.sub(r'@font-face\{[^}]*\}',face,c)
open(D+css[0],'w').write(c)
for f in glob.glob(D+'*.woff*'): os.remove(f)
j=open(D+'app.js').read()
j=re.sub(r'-(800|1600)\.avif','-1200.avif',j)
j=re.sub(r'"/ace/([a-z0-9-]+\.webp)"',r'"./ace/\1"',j)
need={m:re.sub(r'[^a-z0-9.]+','-',urllib.parse.unquote(m).lower()) for m in set(re.findall(r'((?:Preqal|Stefan|stashway|Image1)[A-Za-z0-9%() _.-]*?\.avif)',j))}
for m,n in sorted(need.items(),key=lambda x:-len(x[0])):
    j=j.replace(m,n); shutil.copy(P+urllib.parse.unquote(m),D+n)
open(D+'app.js','w').write(j)
for r,_,fs in os.walk(P):
    for f in fs:
        rel=os.path.relpath(os.path.join(r,f),P)
        if re.match(r'(service-photos|blog-photos|guide-photos)/.*-1200\.avif$',rel) or re.match(r'(images/(hero-bg|dr-gravesande|contact-hero)-.*\.avif|blog-figures/.*\.svg|ace/.*\.webp)$',rel):
            os.makedirs(os.path.dirname(D+rel),exist_ok=True); shutil.copy(P+rel,D+rel)
shutil.copy(P+'logo-intro.png',D+'logo-intro.png')

shutil.copy(P+'favicon-180.png',D+'favicon-180.png')

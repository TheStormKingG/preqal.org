# TEMPORARY: download each live file and look inside it. Not for master.
import urllib.request,urllib.parse,zipfile,io,re,html,sys
B='https://preqal.org/'
OLD=r'BPF|animal|welfare measures|grow-?out|live production|07/11/2024|2[57]/06/202\d|>DP<|>SG<|Department: \d\d|RGS-04-IMS|0[47]/0[47]/202\d|<v>(4583[235]|45880|46245|45842|46207)(\.0)?</v>|<v>(11231|11171|10195|11002|10537|10536|11158|10603|10862|11353|10627|11111|10077|10447|10608|10729|9105|11266)(\.0)?</v>'
NEW={'PRO-01':'YOUR-\\[DOC TYPE\\]','POL-01':'Created: DD/MM/YY','RGS-01':'Internal Audit Register','RGS-05':'<v>1018','RGS-08':'RGS-08-IMS'}
def get(p): return urllib.request.urlopen(urllib.request.Request(B+urllib.parse.quote(p),headers={'User-Agent':'Mozilla/5.0','Cache-Control':'no-cache'}),timeout=60).read()
bad=0
def look(where,name,b):
    global bad
    z=zipfile.ZipFile(io.BytesIO(b)); t=''.join(z.read(n).decode('utf8','ignore') for n in z.namelist() if n.endswith(('.xml','.rels')))
    old=sorted({m[0] for m in re.finditer(OLD,t,re.I)}); k=next((k for k in NEW if k in name),None); ok=k is None or bool(re.search(NEW[k],t)); bad+=bool(old) or not ok
    print('@@note@@scan',where,name,'old:',old,'new shows:',ok)
S=['YOUR-PRO-01-IMS Document Control Procedure.docx','YOUR-RGS-01-IMS Document Master Register.xlsx','YOUR-RGS-05-IMS Competency Register.xlsx','YOUR-RGS-08-IMS Risk Assessment Register.xlsx','YOUR-POL-01-IMS QHSE Policy.docx','Business-Plan-Workbook.docx']
for n in S: look('file',n,get('templates/'+n))
for z in('premium-templates.zip','YOUR-Premium Templates.zip'):
    q=zipfile.ZipFile(io.BytesIO(get(z)))
    for n in q.namelist(): look(z,n,q.read(n))
sys.exit(bool(bad))

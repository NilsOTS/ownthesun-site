"""Public customer-language gate. Findings require editorial review, never automatic replacement."""
from pathlib import Path
from html.parser import HTMLParser
import re, json

FORBIDDEN=re.compile(r"\b(?:pilot(?:[\wäöüß-]*\b)|rollout|content[-\s]+factory|geo[-\s]+first|seed[-\s]+(?:seite|bestand)|intent[-\s]+owner|ap0[0-9](?:-s\d+)?|grenzprüfung|fixierung der pilotgrenze|elbkorridor)\b",re.I)
JS_STRINGS=re.compile(r"""(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)""")
def terms(text):
    return sorted({m.group(0) for m in FORBIDDEN.finditer(text)})
class PublicText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[];self.ignore=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in ('script','style'):
            self.ignore=tag if not (tag=='script' and a.get('type')=='application/ld+json') else None
        for k in ('alt','title','aria-label','placeholder','aria-description'):
            if a.get(k):self.parts.append(a[k])
        if tag=='meta' and a.get('content'):
            # Ignore robots/canonical technical values; all meaningful metadata still checked.
            self.parts.append(a['content'])
        if tag=='input' and a.get('type') in ('button','submit','reset') and a.get('value'):
            self.parts.append(a['value'])
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs);self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if self.ignore==tag:self.ignore=None
    def handle_data(self,data):
        if not self.ignore:self.parts.append(data)
def strings(x):
    if isinstance(x,str):yield x
    elif isinstance(x,list):
        for v in x:yield from strings(v)
    elif isinstance(x,dict):
        for v in x.values():yield from strings(v)
def result(path,text,kind):
    return [{'path':str(path),'surface':kind,'term':t} for t in terms(text)]
def source_findings(root):
    root=Path(root);findings=[]
    for p in sorted((root/'content').rglob('*.md')):
        raw=p.read_text(encoding='utf-8')
        front,end=json.JSONDecoder().raw_decode(raw)
        visible=[v for k in ('title','description','eyebrow','keywords','sources','source_context','imagealt') for v in strings(front.get(k))]
        body=re.sub(r'<!--.*?-->','',raw[end:],flags=re.S)
        # Exclude Markdown link targets, not their visible labels.
        body=re.sub(r'\]\([^)]*\)',']',body)
        findings+=result(p.relative_to(root),' '.join(visible)+' '+body,'source copy')
    for data,fields in [('markets.json',('name','label')),('locations.json',('name',))]:
        for row in json.loads((root/'data'/data).read_text(encoding='utf-8')):
            findings+=result('data/'+data,' '.join(str(row.get(k,'')) for k in fields),'public labels')
    for p in sorted((root/'layouts').rglob('*.html')):
        raw=re.sub(r'{{.*?}}','',p.read_text(encoding='utf-8'),flags=re.S)
        parser=PublicText();parser.feed(raw);parser.close()
        findings+=result(p.relative_to(root),' '.join(parser.parts),'template copy')
    for p in sorted((root/'static/js').glob('*.js')):
        findings+=result(p.relative_to(root),' '.join(JS_STRINGS.findall(p.read_text(encoding='utf-8'))),'JS string review')
    return findings
def review_public(root,preview=False):
    root=Path(root);findings=[]
    for p in sorted(root.rglob('*.html')):
        rel=p.relative_to(root)
        # S03 explicitly private fixtures are not a customer page. Production must not contain them.
        if preview and rel.parts[0]=='ap06-s03-fixtures':continue
        parser=PublicText();parser.feed(p.read_text(encoding='utf-8'));parser.close()
        findings+=result(rel,' '.join(parser.parts),'HTML text/metadata')
    p=root/'index.json'
    if p.is_file():findings+=result('index.json',' '.join(strings(json.loads(p.read_text(encoding='utf-8')))),'search index')
    for p in sorted((root/'js').rglob('*.js')):
        findings+=result(p.relative_to(root),' '.join(JS_STRINGS.findall(p.read_text(encoding='utf-8'))),'JS string review')
    return findings

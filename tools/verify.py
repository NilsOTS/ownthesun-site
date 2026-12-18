"""Static build acceptance: pages, local links, preview indexing, sitemap, assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import argparse, sys, json, hashlib, tomllib, xml.etree.ElementTree as ET
parser_cli=argparse.ArgumentParser(description=__doc__)
parser_cli.add_argument("public", nargs="?", default="public")
parser_cli.add_argument("--mode", choices=("preview","production"), help="Explicit verification mode. Default preserves historical release inference.")
args=parser_cli.parse_args()
root=Path(args.public).resolve()
repo=Path(__file__).resolve().parents[1]
class Page(HTMLParser):
 def __init__(self): super().__init__();self.urls=[];self.h1=0;self.robots=[];self.canonical=[];self.ids=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=="h1":self.h1+=1
  if "id" in a:self.ids.append(a["id"])
  if tag=="meta" and a.get("name")=="robots":self.robots.append(a.get("content",""))
  if tag=="link" and a.get("rel")=="canonical":self.canonical.append(a.get("href",""))
  for k in ("href","src","action"):
   if a.get(k):self.urls.append(a[k])
errors=[]; rendered_indexable=set(); pages=sorted(root.rglob("*.html"));links=0
production_authorized=json.loads((repo/"data/release.json").read_text())["production_authorized"]
preview=(args.mode=="preview") if args.mode else not production_authorized
if not preview and not production_authorized:errors.append("production verification requires authorization")
for p in pages:
 parser=Page();parser.feed(p.read_text(encoding="utf-8"))
 if parser.h1!=1:errors.append(f"{p.relative_to(root)}: {parser.h1} H1")
 if preview and not any("noindex" in r for r in parser.robots):errors.append(f"{p.relative_to(root)}: lacks preview noindex")
 if len(parser.canonical)!=1:errors.append(f"{p.relative_to(root)}: canonical count {len(parser.canonical)}")
 if len(parser.canonical)==1 and not any("noindex" in r for r in parser.robots):rendered_indexable.add(parser.canonical[0])
 for u in parser.urls:
  if not u.startswith("/") or u.startswith("//"):continue
  links+=1; q=root/unquote(urlsplit(u).path).lstrip("/")
  if q.is_dir():q=q/"index.html"
  if not q.is_file():errors.append(f"{p.relative_to(root)}: missing {u}")
 # Legacy sales/automation markers must not appear in public HTML
 for marker in ["automation.ownthesun.de","cdn.consentmanager.net","googletagmanager.com","facebook.net","EKD"]:
  if marker.lower() in p.read_text(encoding="utf-8").lower():errors.append(f"{p.relative_to(root)}: forbidden {marker}")
seed=json.loads((repo/"docs/seed_pages.json").read_text())
for item in seed:
 p=root/item["url"].strip("/")/"index.html" if item["url"]!="/" else root/"index.html"
 if not p.is_file():errors.append("missing seed page "+item["url"])
idx=json.loads((root/"index.json").read_text())
if not idx:errors.append("Search index empty")
tree=ET.parse(root/"sitemap.xml"); ns={"s":"http://www.sitemaps.org/schemas/sitemap/0.9"}
sitemap=[el.text for el in tree.findall("s:url/s:loc",ns)]
for item in seed:
 uri="https://ownthesun.de"+item["url"]
 if item["status"]=="review_before_index" and uri in sitemap:errors.append("noindex in sitemap "+uri)
if set(sitemap)!=rendered_indexable:errors.append("rendered indexable URLs and sitemap differ")
if len(set(sitemap))!=len(sitemap):errors.append("duplicate sitemap URL")
if preview and sitemap:errors.append("preview sitemap must contain zero URLs")
if preview and "Sitemap:" in (root/"robots.txt").read_text():errors.append("preview advertises sitemap")
approval=json.loads((repo/"data/index_approval.json").read_text())["approved_urls"]
approved_uris={"https://ownthesun.de"+url for url in approval}
if not preview and set(sitemap)!=approved_uris:errors.append("production sitemap does not match approval registry")
logo=repo/"static/images/OwnTheSun LOGO FINAL 2000.png"
if hashlib.sha256(logo.read_bytes()).hexdigest()!="fa94d2f398bfaeb09dc8f7a692dc93c317efbfca803842bfe28e426921191ccb":errors.append("Original logo hash mismatch")
# R1.6.1 migration contract: preserve the old FAQ fragment targets and URLs.
legacy_ids={"foerderung","dach","zeit","zahlung","welche-förderungen-gibt-es-aktuell","passt-ihr-dach-für-pv","wie-schnell-ist-die-inbetriebnahme","wie-funktioniert-die-zahlung-ohne-vorkasse","wie-werden-garantien-gehandhabt","was-kostet-eine-anlage"}
faq=Page();faq.feed((root/"faq/index.html").read_text(encoding="utf-8"))
for id_ in sorted(legacy_ids):
 if faq.ids.count(id_)!=1:errors.append("legacy FAQ fragment missing or duplicate: "+id_)
legacy_routes={"/disclaimerkontakt/":"/transparenz/","/disclaimer/":"/transparenz/","/thank-you/":"/kontakt/","/kontakt/thank-you/":"/kontakt/","/ratgeber/":"/wissen/"}
redirects=tomllib.loads((repo/"netlify.toml").read_text(encoding="utf-8")).get("redirects",[])
for old,new in legacy_routes.items():
 matches=[r for r in redirects if r.get("from")==old]
 if len(matches)!=1 or matches[0].get("to")!=new or matches[0].get("status")!=301:
  errors.append("migration redirect not unique/correct: "+old)
 if not (root/new.strip("/")/"index.html").is_file():errors.append("migration redirect target absent: "+new)
 if (root/old.strip("/")/"index.html").is_file():errors.append("migration source shadows redirect: "+old)
if any(r.get("from")=="/*" and r.get("status",301)==200 for r in redirects):errors.append("catch-all rewrite masks 404 status")
for old in ["/","/kontakt/","/faq/","/impressum/","/datenschutz/","/nutzungsbedingungen/"]:
 q=root/old.strip("/")/"index.html"
 if not q.is_file():errors.append("existing public URL removed: "+old)
from customer_language import review_public
copy_findings=review_public(root,preview)
errors.extend("customer-language: "+r["path"]+" | "+r["surface"]+" | "+r["term"] for r in copy_findings)
report={"html_pages":len(pages),"seed_pages":len(seed),"checked_local_links":links,"sitemap_urls":len(sitemap),"editorial_seed_candidates":sum(x["status"]=="content_seed" for x in seed),"search_index_records":len(idx),"legacy_faq_fragments":len(legacy_ids),"legacy_redirect_rules":len(legacy_routes),"customer_language_findings":len(copy_findings),"errors":errors,"status":"PASS" if not errors else "FAIL"}
print(json.dumps(report,indent=2,ensure_ascii=False))
sys.exit(bool(errors))

"""Fail closed: only explicit, verified release decisions permit production."""
from pathlib import Path
import json,sys,tomllib
root=Path(__file__).resolve().parents[1]
cfg=json.loads((root/"data/release.json").read_text(encoding="utf-8"))
params=tomllib.loads((root/"hugo.toml").read_text(encoding="utf-8"))["params"]
approval=json.loads((root/"data/index_approval.json").read_text(encoding="utf-8"))["approved_urls"]
failures=[]
def require(keys):
    failures.extend(k for k in keys if cfg.get(k) is not True)
if "--formtest" in sys.argv:
    require(["free_plan_verified","form_test_authorized","processor_and_retention_reviewed"])
    if cfg.get("production_authorized") or params.get("releaseReady") or approval or not cfg.get("preview_only"):
        failures.append("FORMTEST must remain non-production, no approved indexing")
elif "--production" in sys.argv:
    require(["design_accepted","operator_details_confirmed","operator_and_legal_approved","lead_capture_e2e_passed","production_authorized","free_plan_verified","processor_and_retention_reviewed","mailbox_e2e_passed","index_review_confirmed"])
    mode=cfg.get("contact_mode")
    if mode not in {"netlify","mail"}: failures.append("invalid contact_mode")
    if mode=="netlify": require(["netlify_form_e2e_passed"])
    if cfg.get("preview_only") is not False: failures.append("preview_only must be false")
    if params.get("releaseReady") is not True: failures.append("releaseReady must be true")
    if not params.get("email") or "@" not in params["email"]: failures.append("confirmed contact email missing")
    known={p["url"] for p in json.loads((root/"docs/seed_pages.json").read_text(encoding="utf-8")) if p["status"]=="content_seed"}
    if "/" not in approval or len(approval)!=len(set(approval)) or not set(approval)<=known: failures.append("approved home, known eligible URLs, no duplicates required")
    for path in (root/"content").rglob("*.md"):
        try:
            front,_=json.JSONDecoder().raw_decode(path.read_text(encoding="utf-8"))
            relative=path.parent.relative_to(root/"content").as_posix()
            route=front.get("url") or ("/" if relative=="." else "/"+relative+"/")
            if route in approval and front.get("noindex") is True:
                failures.append(f"{route}: explicitly noindex; review before approval")
        except Exception:
            failures.append(f"{path}: invalid content front matter")
    for route in ["impressum","datenschutz","nutzungsbedingungen"]:
        raw=(root/"content"/route/"index.md").read_text(encoding="utf-8")
        try:
            front,end=json.JSONDecoder().raw_decode(raw)
            body=raw[end:].strip()
            if front.get("legal_release") is not True or len(body)<100: failures.append(f"{route}: insufficient approved text")
            if any(s.casefold() in raw.casefold() for s in ["[[PRÜFEN", "Freigabe erforderlich","Interner Freigabeentwurf","TODO","[BESTÄTIGEN]"]): failures.append(f"{route}: unresolved section")
        except Exception: failures.append(f"{route}: cannot parse content")
if failures:
    print("BUILD BLOCKED – "+", ".join(failures),file=sys.stderr);sys.exit(1)
print("Preflight passed")

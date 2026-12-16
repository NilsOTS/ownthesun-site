"use strict";
document.addEventListener("DOMContentLoaded", () => {
  const cost = document.querySelector("#cost-form");
  if (cost) cost.addEventListener("submit", e=>{
    e.preventDefault(); if (!cost.reportValidity()) return;
    const get=id=>Number(document.getElementById(id).value);
    const currency=document.getElementById("currency").value;
    const format=new Intl.NumberFormat(currency==="CHF"?"de-CH":"de-DE",{style:"currency",currency});
    const kwh=get("kwh"), rate=get("rate")/100, fixed=get("fixed"), red=get("reduction")/100;
    const annual=kwh*rate+fixed, saved=kwh*rate*red;
    const out=document.querySelector("#cost-result");
    out.textContent="";
    [["Jahreskosten heute",format.format(annual)],["Rechnerische Ersparnis pro Jahr",format.format(saved)],["Jahreskosten nach Reduktion",format.format(annual-saved)]].forEach(([k,v])=>{const p=document.createElement("p");const strong=document.createElement("strong");strong.textContent=v;p.append(k+": ",strong);out.append(p)});
    const comparison=document.createElement("div");comparison.className="cost-comparison";comparison.setAttribute("aria-hidden","true");
    [["Heute",annual],["Nach Reduktion",annual-saved]].forEach(([label,value],i)=>{const row=document.createElement("div");row.className="cost-bar-row";const caption=document.createElement("div");caption.className="cost-bar-label";const name=document.createElement("span");name.textContent=label;const amount=document.createElement("strong");amount.textContent=format.format(value);caption.append(name,amount);const track=document.createElement("div");track.className="cost-bar-track";const bar=document.createElement("div");bar.className=i?"cost-bar reduced":"cost-bar";bar.style.width=(annual>0?Math.max(0,Math.min(100,value/annual*100)):0)+"%";track.append(bar);row.append(caption,track);comparison.append(row)});out.append(comparison);
    const p=document.createElement("p");p.className="fine";p.textContent="Grundpreis und Arbeitspreis bleiben in diesem Modell unverändert. Keine Prognose oder Tarifempfehlung.";out.append(p);
    out.hidden=false;
  });
  const pf=document.querySelector("#project-form");
  if(pf){
    let summary="";
    const fields=pf.querySelector("#project-fields");
    const link=document.querySelector("#project-contact");
    pf.addEventListener("input",()=>{document.querySelector("#project-result").hidden=true;link.setAttribute("href","/anfrage/")});
    pf.addEventListener("submit",e=>{
      e.preventDefault();if(!pf.reportValidity())return;
      const val=n=>pf.elements.namedItem(n).value;
      const goal=val("goal");const next={
        "Stromkosten senken":"Stromrechnung, Jahresverbrauch und Arbeitspreis erfassen; Dach-/Balkonpotenzial und Eigenverbrauch prüfen.",
        "Heizkosten senken":"Wärmeverbrauch, Heizsystem und Gebäudezustand erfassen; Heizlast und notwendige Vorlauftemperatur fachlich prüfen lassen.",
        "Heizung modernisieren":"Wärmebedarf, Heizflächen, Aufstellort und örtliche Wärmeplanung klären; vergleichbare Fachangebote einholen.",
        "Mehr Eigenverbrauch":"Erzeugungsprofil und Verbrauchszeiten erfassen; Lastverschiebung und Speicherbedarf vergleichen.",
        "Elektroauto laden":"Fahrleistung, Stellplatz, Ladezeiten und elektrische Anschlussmöglichkeiten durch Fachbetrieb prüfen.",
        "Angebote vergleichen":"Leistungsumfang, Komponenten, Zusatzarbeiten, Garantiebedingungen und Zahlungsplan gegenüberstellen."
      };
      summary="OWN THE SUN – Projekt-Checkliste\n\n"+["Land: "+val("country"),"Ort: "+(val("location")||"Nicht angegeben"),"Immobilie: "+val("property"),"Ziel: "+goal,"Heizung: "+val("heating"),"Zeithorizont: "+val("timing"),"\nNächste Schritte: "+next[goal],"\nHinweis: Orientierung, keine technische Auslegung oder Förderzusage."].join("\n");
      if(link.dataset.copy==="true"){
        const transfer=new URLSearchParams({vorhaben:"1",country:val("country"),location:val("location"),property:val("property")});
        const timing={"Orientierung":"Zunächst Orientierung","Innerhalb 3 Monaten":"Innerhalb 3 Monaten","Innerhalb 12 Monaten":"Innerhalb 12 Monaten"}[val("timing")];
        const service={"Heizung modernisieren":"Heizung erneuern / Wärmepumpe","Elektroauto laden":"Wallbox / Ladeinfrastruktur"}[goal];
        if(timing)transfer.set("timing",timing);
        if(service)transfer.set("service",service);
        link.setAttribute("href","/anfrage/#"+transfer.toString());
      }
      document.querySelector("#project-summary").textContent=summary;document.querySelector("#project-result").hidden=false;
    });
    fields.disabled=false;
    document.querySelector("#download-project").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([summary],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="ownthesun-projekt-check.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
  }
  const cf=document.querySelector("#energy-contact-form");
  if(cf && location.hash){
    const from=new URLSearchParams(location.hash.slice(1));
    if(from.get("vorhaben")==="1"){
      let copied=0;
      for(const field of ["country","location","property","timing","service"]){
        const input=cf.elements.namedItem(field), value=from.get(field);
        if(!value || !input)continue;
        if(input.tagName==="SELECT" && !Array.from(input.options).some(o=>o.value===value))continue;
        input.value=value.slice(0,80);copied++;
        if(field==="property")input.closest("details").open=true;
      }
      history.replaceState(null,"",location.pathname+location.search);
      if(copied)document.querySelector("#prefill-notice").hidden=false;
    }
  }
  const sf=document.querySelector("#search-form");
  if(sf){
    const params=new URLSearchParams(location.search);
    const norm=s=>String(s||"").toLocaleLowerCase("de").replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
    const input=sf.querySelector("#q"), place=sf.querySelector("#search-location"),out=document.querySelector("#search-results");
    input.value=(params.get("q")||params.get("thema")||"").slice(0,100);place.value=(params.get("ort")||"").slice(0,80);
    let load,runId=0;
    const words=s=>norm(s).split(/\s+/).filter(Boolean);
    const matches=(p,t)=>norm(p.title+" "+p.description+" "+p.keywords.join(" ")).includes(t);
    const add=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;out.append(el);return el};
    const result=p=>{const a=document.createElement("a");a.className="result";a.href=p.url;const strong=document.createElement("strong");strong.textContent=p.title;const d=document.createElement("span");d.textContent=p.description;a.append(strong,d);out.append(a)};
    const run=async()=>{
      const id=++runId;out.textContent="";
      const loc=norm(place.value),tokens=words(input.value);
      if(!loc&&!tokens.length){add("p","Geben Sie einen Ort oder ein Thema ein.");return}
      add("p","Inhalte werden gesucht …");
      try{
        const data=await (load||(load=fetch("/index.json").then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{load=null;throw e})));
        if(id!==runId)return;
        out.textContent="";
        const regional=data.filter(p=>p.section==="region"&&p.url.startsWith("/region/de/"));
        const localMatches=l=>regional.filter(p=>p.location && (norm(p.location)===l || p.postcode===l || norm(p.location).replace(/^hamburg /,"")===l || (l==="schenefeld"&&norm(p.location)==="schenefeld bei hamburg")));
        // Old single-field links for exact places retain their regional meaning.
        const legacy=!loc && (norm(input.value)==="hamburg"||localMatches(norm(input.value)).length);
        const chosen=loc||(legacy?norm(input.value):"");
        const query=legacy?[]:tokens;
        if(chosen){
          let local=localMatches(chosen);
          if(chosen==="hamburg")local=regional.filter(p=>p.url==="/region/de/hamburg/");
          add("h2","Regionale Informationen");
          if(local.length){
            if(/^\d{5}$/.test(chosen))add("p","Treffer über eine hinterlegte Beispiel-PLZ, keine flächendeckende Zuordnung.");
            if(chosen==="schenefeld")add("p","Gemeint ist hier ausschließlich Schenefeld bei Hamburg.");
            local.forEach(result);
          }else{
            add("p","Für diesen Ort liegen noch keine eigenen regionalen Informationen vor.");
            const a=add("a","Regionale Übersicht");a.href="/region/";
          }
        }
        if(query.length){
          add("h2","Allgemeine Entscheidungshilfen");
          const found=data.filter(p=>p.section!=="region"&&query.every(t=>matches(p,t))).map(p=>({p,score:query.reduce((n,t)=>n+(norm(p.title).includes(t)?3:0)+1,0)})).sort((a,b)=>b.score-a.score).slice(0,24);
          if(found.length)found.forEach(({p})=>result(p));else{add("p","Keine exakt passenden Themen gefunden.");const a=add("a","Alle Energielösungen ansehen");a.href="/loesungen/"}
        }else if(chosen){
          add("h2","Unabhängig vom Standort");
          for(const url of ["/loesungen/photovoltaik/","/loesungen/waermepumpen/","/loesungen/stromspeicher/","/loesungen/wallbox/"]){const p=data.find(p=>p.url===url);if(p)result(p)}
        }
        const cta=add("a","Projekt-Check starten →");cta.href="/projekt-check/";cta.className="button button-gold";
      }catch{if(id===runId)out.textContent="Die Suche ist derzeit nicht verfügbar. Nutzen Sie die Seitenübersicht."}
    };
    sf.addEventListener("submit",e=>{e.preventDefault();const p=new URLSearchParams();if(place.value.trim())p.set("ort",place.value.trim());if(input.value.trim())p.set("q",input.value.trim());history.replaceState(null,"",location.pathname+(p.size?"?"+p:""));run()});
    if(place.value||input.value)run();
  }
  const home=document.querySelector("#home-search");if(home)home.addEventListener("submit",e=>{if(!home.elements.ort.value&&!home.elements.thema.value){e.preventDefault();location.href="/loesungen/"}});
});

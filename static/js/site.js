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
      document.querySelector("#project-summary").textContent=summary;document.querySelector("#project-result").hidden=false;
    });
    document.querySelector("#download-project").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([summary],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="ownthesun-projekt-check.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
  }
  const sf=document.querySelector("#search-form");
  if(sf){
    const params=new URLSearchParams(location.search);
    const normalized=s=>s.toLocaleLowerCase("de").replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    const q=[params.get("q"),params.get("ort"),params.get("thema")].filter(Boolean).join(" ");
    const input=sf.querySelector("#q"); input.value=q;
    const out=document.querySelector("#search-results");
    const run=async (query)=>{
      out.textContent="";const tokens=normalized(query).split(/\s+/).filter(Boolean);
      if(!tokens.length){out.textContent="Geben Sie einen Ort oder ein Thema ein.";return}
      try{
        const data=await fetch("/index.json").then(r=>{if(!r.ok)throw Error();return r.json()});
        const found=data.map(p=>({p,score:tokens.reduce((n,t)=>n+(normalized(p.title).includes(t)?3:0)+(normalized(p.description+" "+p.keywords.join(" ")).includes(t)?1:0),0)})).filter(s=>s.score>0).sort((a,b)=>b.score-a.score).slice(0,30);
        const heading=document.createElement("p");heading.textContent=found.length?found.length+" passende Inhalte:":"Keine passenden Inhalte. Versuchen Sie einen Ort oder ein anderes Thema.";out.append(heading);
        for(const {p} of found){const a=document.createElement("a");a.className="result";a.href=p.url;const strong=document.createElement("strong");strong.textContent=p.title;const d=document.createElement("span");d.textContent=p.description;a.append(strong,d);out.append(a)}
      }catch{out.textContent="Die Suche ist derzeit nicht verfügbar. Nutzen Sie die Seitenübersicht."}
    };
    sf.addEventListener("submit",e=>{e.preventDefault();if(!sf.reportValidity())return;history.replaceState(null,"","?q="+encodeURIComponent(input.value));run(input.value)});
    if(q)run(q);
  }
  const home=document.querySelector("#home-search");if(home)home.addEventListener("submit",e=>{if(!home.elements.ort.value&&!home.elements.thema.value){e.preventDefault();location.href="/loesungen/"}});
});

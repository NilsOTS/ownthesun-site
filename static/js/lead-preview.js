/* AP02 demo intentionally runs in memory only. No contacts, fetch, storage, network requests or admission as a paid lead. */
"use strict";
(function(root){
  const validCategories = new Set(["heating","pv","storage","wallbox","service","advice"]);
  const commercialHypotheses = new Set(["heating","pv","storage","wallbox","service"]);
  const decisionRoles = new Set(["owner","authorized"]);
  const activeTiming = new Set(["Innerhalb 3 Monaten","Innerhalb 12 Monaten"]);
  function classify(p, knownLocations){
    const reasons=[];
    if(!validCategories.has(p.category)) reasons.push("Leistung noch unklar.");
    if(p.country!=="Deutschland") reasons.push("Für dieses Land können wir Ihnen derzeit keine konkrete Vermittlung zusagen.");
    else if(!knownLocations.has(p.location)) reasons.push("Für Ihren Ort muss die Verfügbarkeit eines passenden Fachbetriebs gesondert geprüft werden.");
    if(!commercialHypotheses.has(p.category)) reasons.push("Allgemeine Orientierung ist noch keine konkrete Projektanfrage.");
    if(!decisionRoles.has(p.role)) reasons.push("Projektentscheidung bzw. Beauftragung noch zu klären.");
    if(!activeTiming.has(p.timing)) reasons.push("Konkreter Projektzeitrahmen noch zu klären.");
    return {state:reasons.length?"orientation_or_review":"profile_ready_for_review",reasons,transmitted:false,billable:false};
  }
  if(typeof module!=="undefined"&&module.exports){module.exports={classify};return}
  root.addEventListener("DOMContentLoaded",()=>{
    const project=document.getElementById("project-form");
    const section=document.getElementById("lead-preview");
    const form=document.getElementById("lead-preview-form");
    if(!project||!section||!form)return;
    const loc=document.getElementById("lead-location");
    const category=document.getElementById("lead-category");
    const role=document.getElementById("lead-role");
    const output=document.getElementById("lead-preview-result");
    const knownLocations=new Set(Array.from(loc.options).map(o=>o.value).filter(x=>x&&x!=="other"));
    const val=name=>project.elements.namedItem(name).value;
    section.hidden=true;
    function evaluate(){
      if(section.hidden||!project.reportValidity()||!form.reportValidity())return;
      const r=classify({country:val("country"),location:loc.value,category:category.value,role:role.value,timing:val("timing")},knownLocations);
      output.replaceChildren();
      const h=document.createElement("h3");
      h.textContent=r.state==="profile_ready_for_review"?"Projektprofil zur weiteren Prüfung vorbereitet":"Weitere Orientierung sinnvoll";
      output.append(h);
      if(r.reasons.length){
        const list=document.createElement("ul");
        r.reasons.forEach(reason=>{const li=document.createElement("li");li.textContent=reason;list.append(li)});
        output.append(list);
      }
      const p=document.createElement("p");p.textContent="Bevor ein Fachbetrieb Sie kontaktieren kann, müssen die Zuständigkeit und der Kontaktweg geklärt werden. Es wurde nichts übermittelt.";output.append(p);
      output.hidden=false;
    }
    form.addEventListener("submit",e=>{e.preventDefault();evaluate()});
    document.getElementById("lead-evaluate").addEventListener("click",evaluate);
    form.addEventListener("change",()=>{output.hidden=true;output.replaceChildren()});
    project.addEventListener("input",()=>{section.hidden=true;output.hidden=true;output.replaceChildren()});
    project.addEventListener("submit",e=>{
      if(!project.checkValidity())return;
      const country=val("country");
      const locationWrap=document.getElementById("lead-location-wrap");
      locationWrap.hidden=country!=="Deutschland";loc.required=country==="Deutschland";
      // Prefill only an exact label match, no implicit PLZ/city association.
      const place=val("location").trim().toLocaleLowerCase("de");
      const match=Array.from(loc.options).find(o=>knownLocations.has(o.value)&&o.textContent.trim().toLocaleLowerCase("de")===place);
      loc.value=country==="Deutschland"&&match?match.value:(country==="Deutschland"?"":"other");
      const goal=val("goal");category.value=goal==="Heizung modernisieren"?"heating":goal==="Elektroauto laden"?"wallbox":"";
      role.value="";
      output.hidden=true;output.replaceChildren();
      section.hidden=false;
    });
  });
})(typeof window!=="undefined"?window:globalThis);

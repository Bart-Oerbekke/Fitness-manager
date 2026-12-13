import {activeDraft,activeThread,filterThreads,referencedAdvice} from "./coach-chat.mjs";

// The model only supplies text. Format a small subset after escaping each span.
export function adviceMarkup(text,escape){
 const inline=s=>s.split(/(\*\*[^*\n]+\*\*)/).map(x=>x.startsWith("**")&&x.endsWith("**")&&x.length>4
   ?"<strong>"+escape(x.slice(2,-2))+"</strong>":escape(x)).join("");
 const blocks=[];
 let list="",paragraph=[];
 function flush(){
  if(paragraph.length)blocks.push("<p>"+paragraph.join("<br>")+"</p>");
  if(list)blocks.push("</"+list+">");
  paragraph=[];list="";
 }
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim(),item=line.match(/^(?:([-*•])|\d+[.)])\s+(.+)/);
  if(!line){flush();continue}
  if(item){
   const kind=item[1]?"ul":"ol";
   if(list!==kind){flush();list=kind;blocks.push("<"+kind+">")}
   blocks.push("<li>"+inline(item[2])+"</li>");
  }else if(/^#{1,4}\s/.test(line)){
   flush();blocks.push("<p><strong>"+inline(line.replace(/^#+\s+/,""))+"</strong></p>");
  }else{
   if(list)flush();
   paragraph.push(inline(line));
  }
 }
 flush();
 return blocks.join("");
}

export function coachViews({h,b,icon}){
 const action=(name,label,run,extra="",attrs="")=>b(icon(name),run,"icon-btn "+extra,
   'aria-label="'+h(label)+'" title="'+h(label)+'" '+attrs);
 const identify=id=>'data-id="'+h(id)+'"';
 const newButton=locked=>action("plus","Nieuw gesprek","chat-new","new-thread",locked);
 function list(space,query,archived,locked){
  const rows=filterThreads(space,query,archived);
  return rows.map(t=>{
   const note=space.drafts.find(d=>d.id===t.id);
   const preview=note?"Concept":t.turns.at(-1)?.advice||"Nog geen berichten";
   return b('<strong>'+h(t.title)+'</strong><span>'+h(preview.replaceAll("**","").replace(/^#+\s*/,"").slice(0,110))+'</span>',
    "chat-open","thread-item",identify(t.id)+(t.id===space.selected?' aria-current="true" ':" ")+locked);
  }).join("")||'<p class="thread-empty">'+(query?"Geen gesprekken gevonden.":archived?"Archief is leeg.":"Nog geen gesprekken.")+'</p>';
 }
 function library(space,query,archived,locked,mobile=false){
  return '<div class="thread-tools"><div class="row between">'+(mobile?b(icon("plus")+"Nieuw gesprek","chat-new","context-action",locked):"<h2>Gesprekken</h2>"+newButton(locked))+'</div>'+
   '<input type="search" id="thread-search" maxlength="100" aria-label="Gesprekken doorzoeken" placeholder="Zoek in gesprekken" value="'+h(query)+'">'+
   '<div class="thread-filter">'+["Actief","Archief"].map((x,i)=>b(x,"chat-filter","",'data-i="'+i+'" aria-pressed="'+(!!i===archived)+'"')).join("")+'</div></div>'+
   '<div class="thread-items">'+list(space,query,archived,locked)+'</div>';
 }
 function workout(turn){
  const w=turn.workout;
  if(!w)return "";
  return b('<span class="proposal-icon">'+icon(w.weeks?"agenda":"dumbbell")+'</span><span><strong>'+h(w.name)+'</strong><small>'+
   [w.weeks?w.weeks.length+" weken":"",w.exercises.length+(w.exercises.length===1?" oefening":" oefeningen"),w.minutes+" min",turn.savedWorkoutId?"Opgeslagen":""].filter(Boolean).join(" · ")+
   '</small></span>'+icon("chevron"),"chat-proposal","proposal",identify(turn.id));
 }
 function message(turn,locked){
  return '<article class="coach-turn"><p class="coach-user-message">'+h(turn.question)+'</p>'+
   '<div class="coach-assistant"><div class="answer-label">'+icon("sparkles")+' Coach</div>'+
   '<div class="coach-advice">'+adviceMarkup(turn.advice,h)+'</div>'+workout(turn)+
   b(icon("copy")+"Gebruik advies","chat-reference","reuse-advice",identify(turn.id)+" "+locked)+
   '</div></article>';
 }
 function composer({space,pending,error,online,sharing,ready,direct,busy}){
  const thread=activeThread(space),draft=activeDraft(space),ref=referencedAdvice(space);
  if(thread?.archived)return '<div class="coach-composer">'+b("Gesprek herstellen","chat-archive","outline full",busy?"disabled":"")+'</div>';
  const hint=error||(!online?"Offline · je concept blijft hier":!direct?"Handmatig delen met ChatGPT":
   !sharing&&!busy?"Niet verbonden · zie Instellingen":"");
  const reference=draft?.source?'<div class="reply-reference"><div><strong>Gekozen advies</strong><span>'+
   h(ref?.advice||"Niet meer beschikbaar")+'</span></div>'+action("close","Verwijzing verwijderen","chat-unlink","","")+'</div>':"";
  const send=action("up",direct?"Verstuur bericht":"Bekijk AI-vraag",direct?"coach-native-ask":"coach-export","primary coach-send",
    pending||(direct&&(!online||busy||!ready||!sharing||draft?.source&&!ref))?"disabled":"");
  return '<div class="coach-composer">'+(hint?'<p role="status" class="composer-status">'+h(hint)+'</p>':"")+reference+
   '<div class="coach-compose-row"><textarea id="coach-question" aria-label="Bericht aan je coach" rows="1" maxlength="1000" placeholder="Vraag je coach…" '+
   (pending?"readonly":"")+'></textarea>'+send+'</div></div>';
 }
 function screen(props){
  const {space,archived,query,context,busy,pending,direct}=props;
  const thread=activeThread(space),locked=pending?"disabled":"";
  const messages=(thread?.turns||[]).map(t=>message(t,locked)).join("");
  const loading=pending?'<article class="coach-turn"><p class="coach-user-message">'+h(pending)+'</p><p role="status" class="coach-thinking"><span aria-hidden="true" class="coach-spinner"></span> Coach denkt na…</p></article>':"";
  const empty='<div class="coach-welcome">'+icon("sparkles")+'<h2>Waar wil je aan werken?</h2>'+
   ["Wat past er vandaag bij mijn herstel?","Maak een workout voor me","Hoe bouw ik op naar mijn wedstrijd?"].map((x,i)=>b(h(x),"chat-suggest","suggestion",'data-i="'+i+'"')).join("")+'</div>';
  const top='<header class="screen-header chat-top">'+action("back","Terug","back","mobile-chat-action",'data-page="today"')+
   '<h1 tabindex="-1">'+h(thread?.title||"Coach")+'</h1>'+
   action("history","Gesprekken","chat-list","mobile-chat-action")+action("more","Gespreksopties","chat-options")+
   action("settings","Instellingen","nav","",'data-page="settings"')+'</header>';
  const lane='<section class="coach-conversation">'+top+
   '<div class="coach-messages" role="region" aria-label="Gespreksgeschiedenis" tabindex="0" aria-busy="'+!!pending+'"><div class="message-column">'+
   (messages||loading?messages+loading:empty)+'</div></div>'+
   '<div class="chat-bottom">'+b(icon("down"),"chat-end","jump-end",'hidden aria-label="Naar laatste bericht"')+
   composer(props)+'</div></section>';
  return '<div class="coach-screen"><aside class="thread-pane" aria-label="Gesprekken">'+
    (props.desktop?library(space,query,archived,locked):"")+'</aside>'+lane+
    '<aside class="context-pane" aria-label="Mijn context">'+(props.desktop?context:"")+'</aside></div>';
 }
 return {screen,library,list};
}

// UI-only helpers: no data, network requests or persisted settings.
export function isKeyboardOpen({layoutHeight,visualHeight,offsetTop=0,scale=1,editing=false}){
 return editing&&Math.abs(scale-1)<0.05&&layoutHeight-visualHeight-Math.max(0,offsetTop)>100;
}
export function motionDuration(direction){return direction==="tab"?140:190}
export function feedback(vibrate,ms=8){try{if(typeof vibrate==="function")vibrate(ms)}catch{}}
export function activeSetSummary(session){
 const sets=(session?.exercises||[]).filter(e=>!e.skipped).flatMap(e=>e.logs||[]);
 return {done:sets.filter(s=>s.done).length,total:sets.length};
}
export function revealFocusedField(el,viewport){
 if(!el?.isConnected||!viewport||typeof el.getBoundingClientRect!=="function")return;
 const r=el.getBoundingClientRect(),top=viewport.offsetTop+12,bottom=viewport.offsetTop+viewport.height-16;
 if(r.bottom>bottom||r.top<top)el.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
}

let authHeaders=()=>({})
function recordReview(source){
  try{
    const key='briefready:usage:'+source
    localStorage.setItem(key,String(Number(localStorage.getItem(key)||0)+1))
  }catch{}
}
const hindiPrompts={
 Deliverable:'क्या बनाना है और कितनी संख्या में?',
 Features:'लॉन्च के समय कौन सी सुविधाएँ चाहिए?',
 Deadline:'डिलीवरी की सही तारीख क्या है?',
 Budget:'बजट कितना है और किस मुद्रा में है?',
 'Content owner':'फोटो और सामग्री कौन देगा और कब?',
 Design:'डिज़ाइन के लिए कौन से उदाहरण पसंद हैं?',
 'Acceptance criteria':'काम को मंज़ूरी देने से पहले क्या जाँचना है?'
}
let began=0
$('clockStart').onclick=()=>{
 if(!$('baseline').value || !$('baseline').reportValidity())return $('baseline').focus()
 began=performance.now()
 $('baseline').disabled=true
 $('clockStart').disabled=true
 $('clockStop').disabled=false
 $('elapsed').textContent='Timing in this tab. Return to Insights when finished.'
 $('stats').close()
}
$('clockStop').onclick=()=>{
 const seconds=Math.round((performance.now()-began)/1000)
 const difference=Math.round(Number($('baseline').value)*60)-seconds
 $('elapsed').textContent=seconds+'s measured · '+Math.abs(difference)+'s '+(difference>=0?'faster':'slower')+' than your entered baseline.'
 $('clockStop').disabled=true
 $('clockStart').disabled=$('baseline').disabled=false
}
function dashboard(){
 const records=Object.keys(projectStore).filter(k=>k.startsWith(prefix)).map(k=>readProject(k.slice(prefix.length))).filter(Boolean)
 const reviewed=records.filter(r=>r.items.length)
 const all=reviewed.flatMap(r=>r.items)
 const box=$('numbers')
 box.replaceChildren()
 element('p',reviewed.length+' reviewed · '+(records.length-reviewed.length)+' drafts · revisions counted separately',box)
 for(const mode of ['local','Gemini']) element('p',mode+' reviews since tracking began: '+(localStorage.getItem('briefready:usage:'+mode)||0),box)
 const conflicts=all.filter(i=>i.choices && pending(i))
 element('h3',conflicts.length+' unresolved conflicts',box)
 for(const field of new Set(conflicts.map(i=>i.field))) element('p',field+' · '+conflicts.filter(i=>i.field===field).length,box)
 const tasks=all.filter(i=>i.status==='Confirmed' && ['Deliverable','Features'].includes(i.field))
 element('p',tasks.filter(i=>i.done).length+' of '+tasks.length+' confirmed work entries complete',box)
 element('p','Based on this browser profile only. No usage data is sent.',box)
 $('stats').showModal()
}
$('metrics').onclick=dashboard
$('language').onclick=()=>{
 const hi=document.documentElement.lang!=='hi'
 document.documentElement.lang=hi?'hi':'en'
 for(const [id,en,hindi] of [
 ['history','Projects','प्रोजेक्ट'],['new','+ New brief','+ नया ब्रीफ़'],['help','How it works','कैसे काम करता है'],
 ['run','Review request →','अनुरोध जाँचें →'],['sample','Try example ↗','उदाहरण देखें ↗'],['clear','Clear','साफ़ करें'],
 ['brief','Copy brief','ब्रीफ़ कॉपी करें'],['ask','Copy questions','सवाल कॉपी करें'],['changes','Compare follow-up ↗','बदलाव देखें ↗'],
 ['export','Download PDF ↓','PDF डाउनलोड करें ↓'],['metrics','Insights','आँकड़े'],['language','हिन्दी','English'],
 ['reviewTab','Review','समीक्षा'],['briefTab','Brief','ब्रीफ़'],['tasksTab','Checklist','कार्य सूची'],['questionsTab','Questions','सवाल']]){
 const button=$(id)
 if(button.firstChild?.nodeType===3)button.firstChild.nodeValue=(hi?hindi:en)+' '
 }
 for(const [id,english,hindi] of [
 ['libraryTitle','Project history','प्रोजेक्ट इतिहास'],['upload','Sync existing local projects','स्थानीय प्रोजेक्ट सिंक करें'],
 ['logout','Sign out','साइन आउट'],['signup','Create account','खाता बनाएँ'],['refresh','Refresh / Retry sync','फिर से सिंक करें'],
 ['createSpace','Create empty workspace','नई कार्यस्थली बनाएँ'],['openSpace','Open / refresh','खोलें / ताज़ा करें'],
 ['addShared','Add current request','वर्तमान अनुरोध जोड़ें'],['tasksTab','Checklist','कार्य सूची'],
 ['shareRoom','Live room','लाइव रूम'],['clockStart','Start timer','टाइमर शुरू करें'],['clockStop','Finish brief','ब्रीफ़ पूरा करें']
 ]){
  const el=$(id)
  if(el && !el.children.length) el.textContent=hi?hindi:english
 }
 if(items.length) render(items)
}
;(function setupRoom(){
 if(!$('ai') || $('ai').hidden)return
 let id=location.hash.match(/^#room=([a-f0-9]{48})$/)?.[1]
 let current,interval,working=false
 const dialog=$('room'), editor=$('sharedText')
 async function send(op){
  if(working)return
  working=true
  try{
   const resp=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,id,text:op==='create'?input.value:op==='publish'?editor.value:undefined,comment:op==='comment'?$('remark').value:undefined,version:current?.version})})
   if(!resp.ok)throw Error(resp.status===409?'Another edit arrived. Copy your draft, then load latest.':'Room unavailable. Check the request or create a fresh room.')
   const result=await resp.json()
   if(op==='create'){id=result.id;return}
   $('shared').hidden=false
   $('hostRoom').hidden=true
   const draft=current && editor.value!==current.text && op!=='publish' && op!=='reload'
   const stale=draft && result.version!==current.version
   if(!draft)editor.value=result.text
   if(!stale)current=result
   if(op==='comment')$('remark').value=''
   $('revision').textContent='Version '+result.version+' · Expires '+new Date(result.until).toLocaleTimeString()
   $('discussion').replaceChildren()
   for(const c of result.comments) element('li','v'+c.version+' · '+c.text,$('discussion'))
   $('liveState').textContent=stale?'New version available. Copy your draft before loading latest.':'Connected · Updates every 5 seconds'
  }catch(e){$('liveState').textContent=e.message}
  finally{working=false}
 }
 function join(){
   send('read')
   clearInterval(interval)
   interval=setInterval(()=>{if(!document.hidden)send('read')},5000)
 }
 $('shareRoom').hidden=false
 $('shareRoom').onclick=()=>{dialog.showModal();if(id)join()}
 dialog.onclose=()=>clearInterval(interval)
 $('hostRoom').onclick=async()=>{
   if(!input.value.trim())return $('liveState').textContent='Enter a request first.'
   if(!confirm('Share only the source request with everyone who has the link?'))return
   await send('create')
   if(id)join()
 }
 $('invite').onclick=()=>copy($('invite'),location.origin+'/#room='+id)
 $('latest').onclick=()=>send('reload')
 $('publishRoom').onclick=()=>send('publish')
 $('sendRemark').onclick=()=>send('comment')
 $('importRoom').onclick=()=>{
   if(!current || !confirm('Save the latest published message locally? Signed-in projects also sync to Firebase.'))return
   if(!newProject())return
   dialog.close()
   input.value=current.text
   input.dispatchEvent(new Event('input',{bubbles:true}))
   $('run').click()
 }
 if(id)$('shareRoom').click()
})()

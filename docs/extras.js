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
function dashboard(){
 const box=$('numbers')
 box.replaceChildren()
 const source=input.value.trim()
 const findings=items.map(i=>({field:i.field,status:i.status,value:i.value}))
 const snapshot=JSON.stringify(findings)
 const unchanged=()=>source===input.value.trim() && snapshot===JSON.stringify(items.map(i=>({field:i.field,status:i.status,value:i.value})))
 const currentRoom=$('stats')
 element('p','Compare the original message with your decisions before you send a quote.',box)
 if(!source || !items.length){
   element('p','Review a client request first.',box)
   action(box,'Go to request',()=>{currentRoom.close();input.focus()})
 }else{
   const open=items.filter(pending)
   const conflicts=open.filter(i=>i.choices)
   element('b',conflicts.length+' conflicts · '+open.length+' open questions',box)
   if(open.length)action(box,'View questions',()=>{currentRoom.close();activate($('questionsTab'));$('questionsTab').focus()})
   if($('ai') && !$('ai').hidden){
     const run=action(box,'Check scope with Gemini',async()=>{
       if(!unchanged())return note.textContent='Reopen Insights for the current project.'
       if(!confirm('Send the original request and edited decisions to Gemini? Free-tier data may be used for training. Use synthetic or public requests only.'))return
       run.disabled=true
       panel.replaceChildren()
       note.textContent='Checking assumptions and delivery risks…'
       try{
         const response=await fetch('/review',{method:'POST',headers:{'Content-Type':'application/json',...authHeaders()},body:JSON.stringify({text:source,decisions:findings})})
         if(!response.ok)throw Error(response.status===429?'AI quota reached. Try later.':response.status===400?'Shorten the brief and try again.':'AI unavailable. Your local review is still available.')
         const risks=await response.json()
         if(!run.isConnected || !unchanged())return
         note.textContent=risks.length?'Gemini suggestions · Verify each quote before sharing.':'No additional risks flagged. Verify the scope with your client.'
         for(const r of risks){
           const card=element('article','',panel)
           element('b',r.risk,card)
           element('blockquote','“'+r.quote+'”',card)
           element('p',r.impact,card)
           element('strong',r.ask,card)
         }
         if(risks.length)action(panel,'Copy client questions',button=>copy(button,risks.map(r=>r.ask).join('\n')))
       }catch(e){note.textContent=e.message}
       finally{run.disabled=false}
     })
     run.id='scopeAI'
     const note=element('p','Only runs when you approve. Sends the request and decisions to Gemini.',box)
     note.setAttribute('role','status')
     const panel=element('div','',box)
   }else element('p','AI scope checks are available on Render.',box)
 }
 currentRoom.showModal()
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

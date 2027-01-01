// Session tokens stay in this tab's memory. Local autosave remains independent.
;(async function cloudBackups(){
  const config=await fetch('/cloud-config').catch(()=>null)
  if(!config?.ok) return
  const {key}=await config.json()
  const database='https://firestore.googleapis.com/v1/projects/briefready-5be5b/databases/(default)/documents/users/'
  let closeTeam=()=>{}
  let table=''
  const notice=message=>$('cloudNotice').textContent=message
  let token=''
  authHeaders=()=>token?{Authorization:'Bearer '+token}:{}
  let timer, debounce, uid, busy=false, syncing=false
  const dirty=new Set()
  const link=id=>'briefready:sync:'+id
  const binding=id=>JSON.parse(projectStore.getItem(link(id)) || 'null')
  const signal=msg=>{
    $('syncState').textContent=msg
    $('syncState').hidden=!token
  }
  function schedule(){
    clearTimeout(debounce)
    if(!token || !dirty.size) return
    signal('Cloud sync pending')
    debounce=setTimeout(()=>run(flush),2500)
  }
  function queue(id){
    if(!id) return
    const record=binding(id)
    if(record && token && record.uid!==uid) return signal('Local only · linked to another account')
    if(!record && token && syncing) projectStore.setItem(link(id),JSON.stringify({uid,group:crypto.randomUUID()}))
    if(binding(id)?.uid===uid && token){
      dirty.add(id)
      schedule()
    }
  }
  window.addEventListener('brief-saved',event=>{
    try{queue(event.detail)}catch{signal('Cloud paused · check storage')}
  })
  window.addEventListener('online',schedule)
  window.addEventListener('beforeunload',e=>{
    if(dirty.size && token){e.preventDefault();e.returnValue=true}
  })
  async function flush(){
    const session=token
    for(const id of [...dirty]){
      if(!session || session!==token) return
      const record=binding(id)
      const project=readProject(id)
      if(!project || record?.uid!==uid){dirty.delete(id);continue}
      const payload=JSON.stringify({...project,id:record.group})
      if(new TextEncoder().encode(payload).length>900000) throw Error('Project too large for cloud sync. Local copy kept.')
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))
      const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
      if(session!==token) return
      if(record.hash!==hash){
        const title=(project.title || project.text.slice(0,64) || 'Untitled').slice(0,100)
        const path=table+'?documentId=sync_'+record.group+'_'+hash
        await request(path,'POST',{fields:{title:{stringValue:title},created:{integerValue:String(project.updated)},payload:{stringValue:payload}}})
        if(session!==token)return
        projectStore.setItem(link(id),JSON.stringify({...record,hash}))
      }
      if(readProject(id)?.updated===project.updated) dirty.delete(id)
    }
    if(!dirty.size) signal('Synced to Firebase')
    if($('library').open) await list()
  }
  function reset(){
    closeTeam()
    projectStore=localStorage
    if(uid) changeWorkspace('')
    $('upload').hidden=false
    clearTimeout(timer)
    clearTimeout(debounce)
    dirty.clear()
    syncing=false
    uid=null
    $('syncState').hidden=true
    table=token=''
    $('backups').replaceChildren()
    $('who').textContent=''
    $('account').hidden=true
    $('credentials').hidden=false
    $('password').value=''
  }
  async function request(path,method='GET',body){
    const headers={'Content-Type':'application/json'}
    if(token) headers.Authorization='Bearer '+token
    const url=path.startsWith('/')?'https://identitytoolkit.googleapis.com/v1/accounts:'+path.slice(1)+'?key='+encodeURIComponent(key):path
    const response=await fetch(url,{method,headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)})
    if(response.status===409 && path.includes('?documentId=sync_')) return null
    if(!response.ok){
      if(response.status===401) reset()
      throw Error(response.status===429?'Too many attempts. Try later.':'Cloud request failed. Check your sign-in and connection. Local projects are unchanged.')
    }
    return response.status===204 || method==='DELETE' || response.headers.get('content-length')==='0' || path===table ? null : response.json()
  }
  async function run(work){
    if(busy) return schedule()
    busy=true
    const controls=[...$('cloud').querySelectorAll('button')]
    for(const button of controls) button.disabled=true
    notice('Working…')
    try{await work()}catch(e){notice(e.message);if(dirty.size) signal("Cloud paused · Projects → Retry sync")}
    finally{busy=false;for(const button of controls) button.disabled=false}
  }
  async function list(){
    const session=token
    const rows=[]
    let page=''
    do{
      const result=await request(table+'?mask.fieldPaths=title&mask.fieldPaths=created&pageSize=50&pageToken='+encodeURIComponent(page))
      if(!session || session!==token) return
      for(const doc of result.documents || []) rows.push({title:doc.fields.title.stringValue,created_at:doc.fields.created.integerValue*1,id:doc.name.split('/').pop()})
      page=result.nextPageToken
    }while(page)
    rows.sort((a,b)=>b.created_at-a.created_at)
    const box=$('backups')
    box.replaceChildren()
    const seen=new Set()
    for(const row of rows){
      const group=row.id.startsWith('sync_')?row.id.split('_')[1]:row.id
      const older=seen.has(group)
      seen.add(group)
      const label=row.title+' · '+new Date(row.created_at).toLocaleString()
      const card=element('div','',box)
      element('p',label,card)
      const path=table+'/'+encodeURIComponent(row.id)
      if(older) card.hidden=true
      action(card,'Open project',()=>run(async()=>{
        const data=await request(path)
        if(!session || session!==token) return
        const project=JSON.parse(data.fields.payload.stringValue)
        if(typeof project?.text!=='string' || !Array.isArray(project.items)) throw Error('Backup unavailable.')
        if(!confirm('Open on this device? A local copy remains accessible in this browser profile after sign-out.')) return notice('Restore cancelled.')
        if(!newProject()) return notice('Restore cancelled.')
        const id=crypto.randomUUID()
        const hash=row.id.startsWith('sync_')?row.id.split('_')[2]:null
        projectStore.setItem(link(id),JSON.stringify({uid,group:older?crypto.randomUUID():group,hash}))
        projectStore.setItem(prefix+id,JSON.stringify({...project,id}))
        loadProject({...project,id})
        historyList()
        $('library').close()
        signal('Cloud project opened · Local copy saved')
      }))
      action(card,'Delete backup',()=>run(async()=>{
        if(!confirm('Delete this cloud backup permanently? '+label)) return notice('Cancelled.')
        await request(path,'DELETE')
        await list()
      }))
    }
    if(rows.length>seen.size) action(box,'Show older versions',()=>{
      for(const card of box.children) card.hidden=false
    })
    notice(seen.size+' cloud projects · '+rows.length+' saved versions')
  }
  $('credentials').onsubmit=e=>{
    e.preventDefault()
    const signup=e.submitter===$('signup')
    const email=$('email').value.trim()
    const password=$('password').value
    $('password').value=''
    run(async()=>{
      const result=await request(signup?'/signUp':'/signInWithPassword','POST',{email,password,returnSecureToken:true})
      uid=result.localId
      token=result.idToken
      closeTeam=teamWorkspace(uid,request,database.split('/users/')[0]+'/workspaces')
      table=database+encodeURIComponent(result.localId)+'/backups'
      timer=setTimeout(()=>{reset();notice('Session ended. Sign in again.')},result.expiresIn*1000)
      $('who').textContent='Signed in as '+result.email+' · This tab only'
      $('credentials').hidden=true
      $('account').hidden=false
      if($('sharedDevice').checked){
        projectStore=temporaryStore()
        $('upload').hidden=true
      }
      changeWorkspace(uid)
      if(projectStore!==localStorage)$('who').textContent+=' · Temporary local session. Wait for Firebase sync before leaving.'
      syncing=true
      for(const k of Object.keys(projectStore).filter(k=>k.startsWith(prefix))){
        const id=k.slice(prefix.length)
        if(binding(id)?.uid===uid) queue(id)
      }
      await list()
    })
  }
  $('logout').onclick=()=>run(async()=>{
    if(dirty.size) await flush()
    const temporary=projectStore!==localStorage
    reset()
    if(temporary)return notice('Temporary projects cleared from this tab. Cloud backups remain.')
    notice('Signed out. Local projects remain in this browser.')
  })
  $('history').addEventListener('click',()=>{if(token && !busy) run(dirty.size?flush:list)})
  $('refresh').onclick=()=>run(dirty.size?flush:list)
  $('upload').onclick=()=>run(async()=>{
    const ids=Object.keys(projectStore).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)).filter(id=>!binding(id) && readProject(id))
    if(!ids.length)return notice('No unlinked local projects.')
    if(!confirm('Upload all '+ids.length+' unlinked local projects, including client text and drafts, to '+$('who').textContent+'? Only continue if all are yours.')) return notice('Cancelled.')
    for(const id of ids) queue(id)
    clearTimeout(debounce)
    await flush()
    historyList()
  })
  $('cloud').hidden=false
})()

// Session tokens stay in this tab's memory. Local autosave remains independent.
;(async function cloudBackups(){
  const config=await fetch('/cloud-config').catch(()=>null)
  if(!config?.ok) return
  const {key}=await config.json()
  const database='https://firestore.googleapis.com/v1/projects/briefready-5be5b/databases/(default)/documents/users/'
  let table=''
  const notice=message=>$('cloudNotice').textContent=message
  let token=''
  let timer
  function reset(){
    clearTimeout(timer)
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
    if(!response.ok){
      if(response.status===401) reset()
      throw Error(response.status===429?'Too many attempts. Try later.':'Cloud request failed. Check your sign-in and connection. Local projects are unchanged.')
    }
    return response.status===204 || method==='DELETE' || response.headers.get('content-length')==='0' || path===table ? null : response.json()
  }
  async function run(work){
    const controls=[...$('cloud').querySelectorAll('button')]
    for(const button of controls) button.disabled=true
    notice('Working…')
    try{await work()}catch(e){notice(e.message)}
    finally{for(const button of controls) button.disabled=false}
  }
  async function list(){
    const rows=[]
    let page=''
    do{
      const result=await request(table+'?mask.fieldPaths=title&mask.fieldPaths=created&pageSize=50&pageToken='+encodeURIComponent(page))
      for(const doc of result.documents || []) rows.push({title:doc.fields.title.stringValue,created_at:doc.fields.created.integerValue*1,id:doc.name.split('/').pop()})
      page=result.nextPageToken
    }while(page)
    rows.sort((a,b)=>b.created_at-a.created_at)
    const box=$('backups')
    box.replaceChildren()
    for(const row of rows){
      const label=row.title+' · '+new Date(row.created_at).toLocaleString()
      const card=element('div','',box)
      element('p',label,card)
      const path=table+'/'+encodeURIComponent(row.id)
      action(card,'Restore local copy',()=>run(async()=>{
        const data=await request(path)
        const project=JSON.parse(data.fields.payload.stringValue)
        if(typeof project?.text!=='string' || !Array.isArray(project.items)) throw Error('Backup unavailable.')
        if(!confirm('Save a separate copy in this browser? Anyone using this browser profile can read it after sign-out.')) return notice('Restore cancelled.')
        if(!newProject()) return notice('Restore cancelled.')
        loadProject({...project,id:crypto.randomUUID()})
        saveProject()
        historyList()
        notice('Check the local save indicator before continuing.')
      }))
      action(card,'Delete backup',()=>run(async()=>{
        if(!confirm('Delete this cloud backup permanently? '+label)) return notice('Cancelled.')
        await request(path,'DELETE')
        await list()
      }))
    }
    notice(rows.length+' backups in your account')
  }
  $('credentials').onsubmit=e=>{
    e.preventDefault()
    const signup=e.submitter===$('signup')
    const email=$('email').value.trim()
    const password=$('password').value
    $('password').value=''
    run(async()=>{
      const result=await request(signup?'/signUp':'/signInWithPassword','POST',{email,password,returnSecureToken:true})
      token=result.idToken
      table=database+encodeURIComponent(result.localId)+'/backups'
      timer=setTimeout(()=>{reset();notice('Session ended. Sign in again.')},result.expiresIn*1000)
      $('who').textContent='Signed in as '+result.email+' · This tab only'
      $('credentials').hidden=true
      $('account').hidden=false
      await list()
    })
  }
  $('logout').onclick=()=>run(async()=>{
    reset()
    notice('Signed out. Local projects remain in this browser.')
  })
  $('refresh').onclick=()=>run(list)
  $('upload').onclick=()=>run(async()=>{
    if(!activeId || $('saved').classList.contains('warning')) return notice('Save a local project first.')
    const project=readProject(activeId)
    if(!project) return notice('Reopen the local project first.')
    const title=project.title || project.text.slice(0,64) || 'Untitled'
    if(!confirm('Upload this request, decisions, draft answers and progress to Firebase? '+title)) return notice('Cancelled.')
    const payload=JSON.stringify(project)
    if(new TextEncoder().encode(payload).length>900000) return notice('Backup too large. Local project preserved.')
    await request(table,'POST',{fields:{title:{stringValue:title.slice(0,100)},created:{integerValue:String(Date.now())},payload:{stringValue:payload}}})
    await list()
  })
  $('cloud').hidden=false
})()

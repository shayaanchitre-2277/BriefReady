function combineChanges(base,local,remote){
  if(local===base)return remote
  if(remote===base || remote===local)return local
  const rows=[base,local,remote].map(v=>v.split('\n'))
  if(rows.some(r=>r.length!==rows[0].length))return null
  const result=[]
  for(let i=0;i<rows[0].length;i++){
    const [original,mine,theirs]=rows.map(r=>r[i])
    if(mine!==original && theirs!==original && mine!==theirs)return null
    result.push(mine===original?theirs:mine)
  }
  return result.join('\n')
}
if(typeof module!=='undefined')module.exports=combineChanges
function teamWorkspace(uid,request,endpoint){
  const panel=$('teamPanel')
  const status=msg=>$('teamStatus').textContent=msg
  let active=true,doc,busy=false
  $('teamIdentity').textContent='Your UID: '+uid
  async function task(fn){
    if(busy || !active)return
    busy=true
    status('Connecting…')
    try{await fn()}catch{if(active)status('Unable to save or open. Check membership, rules and connectivity. Copy unsaved edits before refreshing.')}
    finally{busy=false}
  }
  function show(result){
    if(!active)return
    const candidate=result
    const f=candidate.fields
    const owner=uid===f.owner.stringValue
    const members=f.members.mapValue.fields || {}
    const role=owner?'owner':members[uid]?.stringValue
    const entries=JSON.parse(f.body.stringValue)
    if(!Array.isArray(entries) || entries.length>60 || entries.some(e=>typeof e?.text!=='string'||e.text.length>8000||typeof e.title!=='string'||typeof e.id!=='string'||!Array.isArray(e.comments)||e.comments.some(c=>typeof c!=='string')))throw Error('Invalid workspace')
    doc=candidate
    $('spaceId').value=result.name.split('/').pop()
    $('spaceBody').hidden=false
    $('roleInfo').textContent='Access: '+role+' · '+entries.length+' shared requests'
    $('manageSpace').hidden=!owner
    $('addShared').hidden=role==='viewer'
    $('memberList').replaceChildren()
    for(const [id,v] of Object.entries(members))element('li',id+' · '+v.stringValue,$('memberList'))
    const cards=$('spaceCards')
    cards.replaceChildren()
    for(const [index,entry] of entries.entries()){
      const box=element('div','',cards)
      element('h3',entry.title,box)
      const edit=element('textarea','',box)
      edit.value=entry.text
      edit.setAttribute('aria-label','Shared request '+(index+1))
      edit.readOnly=role==='viewer'
      if(!edit.readOnly)action(box,'Save shared edit',()=>task(async()=>{
        const latest=await request(endpoint+'/'+doc.name.split('/').pop())
        if(!active)return
        const data=JSON.parse(latest.fields.body.stringValue)
        const row=data.find(i=>i.id===entry.id)
        const merged=combineChanges(entry.text,edit.value,row.text)
        if(merged===null){
          status('Conflicting edits. Copy your draft, compare the latest wording below, then refresh.')
          element('p','Latest: '+row.text,box)
          return
        }
        if(!merged.trim() || merged.length>8000)return status('Use 1 to 8,000 characters.')
        row.text=merged
        await write(latest,data)
      }))
      action(box,'Review a copy',()=>{
        if(!confirm('Make a local copy of the published request? Signed-in copies also sync privately.'))return
        if(!newProject())return
        $('library').close()
        input.value=entry.text
        input.dispatchEvent(new Event('input',{bubbles:true}))
        $('run').click()
      })
      for(const comment of entry.comments)element('p',comment,box)
      if(!edit.readOnly){
        const note=element('input','',box)
        note.setAttribute('aria-label','Comment on request '+(index+1))
        note.maxLength=400
        action(box,'Add comment',()=>task(async()=>{
          if(!note.value.trim())return status('Enter a comment.')
          entry.comments.push(note.value.trim())
          try{await write(doc,entries)}catch(e){entry.comments.pop();throw e}
        }))
      }
    }
    status('Workspace loaded. Refresh to see changes. Copy any drafts before refreshing.')
  }
  async function write(source,data,roles){
    const fields=structuredClone(source.fields)
    fields.body.stringValue=JSON.stringify(data)
    if(roles)fields.members={mapValue:{fields:roles}}
    if(new TextEncoder().encode(fields.body.stringValue).length>85000)return status('Workspace full. Create another workspace.')
    const path=endpoint+'/'+source.name.split('/').pop()+'?currentDocument.updateTime='+encodeURIComponent(source.updateTime)
    show(await request(path,'PATCH',{fields}))
  }
  $('deleteSpace').onclick=()=>task(async()=>{
    if(!confirm('Delete all shared requests and comments permanently? Private projects stay saved.'))return
    await request(endpoint+'/'+doc.name.split('/').pop()+'?currentDocument.updateTime='+encodeURIComponent(doc.updateTime),'DELETE')
    if(!active)return
    $('spaceBody').hidden=true
    $('spaceCards').replaceChildren()
    $('spaceId').value=''
    doc=null
    status('Workspace deleted.')
  })
  $('createSpace').onclick=()=>task(async()=>{
    const id=crypto.randomUUID()
    show(await request(endpoint+'?documentId='+id,'POST',{fields:{owner:{stringValue:uid},members:{mapValue:{fields:{}}},body:{stringValue:'[]'}}}))
  })
  $('openSpace').onclick=()=>task(async()=>{
    const id=$('spaceId').value.trim()
    if(!/^[a-f0-9-]{36}$/.test(id))return status('Paste the workspace ID.')
    show(await request(endpoint+'/'+id))
  })
  $('spaceId').oninput=()=>{$('spaceBody').hidden=true}
  $('grant').onclick=()=>task(async()=>{
    const id=$('memberUid').value.trim()
    if(!/^[a-zA-Z0-9_-]{10,128}$/.test(id)||id===uid)return status('Enter another member’s UID.')
    const roles={...doc.fields.members.mapValue.fields}
    if($('membership').value==='remove')delete roles[id]
    else roles[id]={stringValue:$('membership').value}
    await write(doc,JSON.parse(doc.fields.body.stringValue),roles)
  })
  $('addShared').onclick=()=>task(async()=>{
    if(!input.value.trim() || !confirm('Share the entire current request and project title with all members?'))return status('No request shared.')
    const data=JSON.parse(doc.fields.body.stringValue)
    if(data.length>=60)return status('Maximum 60 requests per workspace.')
    data.push({id:crypto.randomUUID(),title:$('title').value || 'Request '+(data.length+1),text:input.value,comments:[]})
    await write(doc,data)
  })
  return ()=>{
    active=false
    panel.open=false
    $('spaceCards').replaceChildren()
    $('memberList').replaceChildren()
    for(const id of ['memberUid','spaceId'])$(id).value=''
    $('spaceBody').hidden=true
    $('teamIdentity').textContent=$('roleInfo').textContent=''
    status('')
    doc=null
  }
}

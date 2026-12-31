const $ = id => document.getElementById(id)
const input = $('request')
const prompts = {
  Deliverable:'What exactly should we deliver, and in what quantity?',
  Features:'Which features must be available at launch?',
  Deadline:'What exact date should we plan for delivery?',
  'Content owner':'Who will supply the copy and images, and when?',
  Design:'Which visual references should we follow?',
  'Acceptance criteria':'What checks must pass before you sign off?'
}
let items = []
function element(tag, text, parent){
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}
function action(parent, label, handler){
  const button = element('button',label,parent)
  button.onclick = handler
  return button
}
function render(data){

  items = data
  items.sort((a,b)=>Number(!!b.choices)-Number(!!a.choices))
  $('results').replaceChildren()
  $('outputs').hidden = false
  for(const item of items){
    const row = element('article','',$('results'))
    const status = element('select','',row)
    status.setAttribute('aria-label',item.field+' status')
    for(const name of ['Confirmed','Unclear','Missing','Excluded']){
      status.add(new Option(name,name,false,item.status===name))
    }
    element('b',item.field,row)
    if(item.choices){
      element('p','Conflicting instructions · Choose the current scope',row)
      for(const choice of item.choices){
        action(row,choice.quote,()=>{
          item.answer=''
          item.value=edit.value=choice.quote
          item.status=status.value=choice.excluded?'Excluded':'Confirmed'
          item.done=false
          sync()
        }).className='quote'
      }
    }
    if(item.quote){
      action(row,'“'+item.quote+'”',()=>{
        input.focus()
        const start = input.value.indexOf(item.quote)
        input.setSelectionRange(start,start+item.quote.length)
      }).className='quote'
    }
    const edit = element('input','',row)
    edit.placeholder='Add a decision or client answer'
    edit.value=item.value
    edit.setAttribute('aria-label',item.field+' decision')
    const note = element('small','',row)
    function sync(refresh=true){
      note.textContent = item.value!==item.original ? 'Edited by you' : ''
      if(!item.value.trim() && ['Confirmed','Excluded'].includes(item.status)){
        status.value=item.status='Missing'
      }
      status.className=item.status
      if(refresh) outputs()
    }
    edit.oninput=()=>{
      item.answer=''
      item.value=edit.value
      item.done=false
      sync()
    }
    status.onchange=()=>{
      item.status=status.value
      item.done=false
      sync()
    }
    sync(false)
  }

  outputs()
}
const tabs = Array.from(document.querySelectorAll('[role=tab]'))
function activate(tab){
  for(const button of tabs){
    const active = button===tab
    button.setAttribute('aria-selected',String(active))
    button.tabIndex=active?0:-1
    $(button.getAttribute('aria-controls')).hidden=!active
  }
}
tabs.forEach((tab,index)=>{
  tab.onclick=()=>activate(tab)
  tab.onkeydown=event=>{
    const next={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:tabs.length-1}[event.key]
    if(next===undefined) return
    event.preventDefault()
    const target=tabs[(next+tabs.length)%tabs.length]
    activate(target)
    target.focus()
  }
})
const pending = item=>['Missing','Unclear'].includes(item.status)
function questionFor(item){
  return item.question || prompts[item.field] || 'Could you clarify '+item.field+'?'
}
function updateProgress(){
  const total=$('tasks').querySelectorAll('input').length
  const completed=$('tasks').querySelectorAll(':checked').length
  $('progress').hidden=!total
  $('progress').max=total || 1
  $('progress').value=completed
  $('tasksTab').querySelector('span').textContent=completed+'/'+total
}
function outputs(){
  const questions=$('questions'), draft=$('decisions')

  questions.replaceChildren()
  draft.replaceChildren()

  for(const [index,item] of items.entries()){
    if(!pending(item)) continue
    const row=element('li','',questions)
    element('b',questionFor(item),row)
    if(item.quote) element('p','“'+item.quote+'”',row)
    const answer=element('input','',row)
    answer.placeholder='Record the client’s answer'
    answer.setAttribute('aria-label',item.field+' answer')
    answer.value=item.answer || ''
    const confirmAnswer=action(row,'Confirm answer',()=>apply('Confirmed'))
    const exclude=action(row,'Exclude',()=>apply('Excluded'))
    function validateAnswer(){
      item.answer=answer.value
      confirmAnswer.disabled=exclude.disabled=!answer.value.trim()
    }
    answer.oninput=validateAnswer
    validateAnswer()
    function apply(status){
      item.value=answer.value.trim()
      item.status=status
      item.done=false
      render(items)
      const remaining=questions.querySelectorAll('input')
      const target=remaining[Math.min(remaining.length-1,position)] || $('questionsTab')
      target.focus()
    }
    const position=questions.children.length-1
    if(item.choices) action(row,'Compare instructions',()=>{
      activate($('reviewTab'))
      $('results').children[index].querySelector('button').focus()
    })
  }
  updateTasks()
  const open=questions.children.length
  for(const [status,title] of [['Confirmed','In scope'],['Excluded','Out of scope'],['Pending','To be confirmed']]){
    const group=items.filter(i=>pending(i)?status==='Pending':i.status===status)
    if(!group.length) continue
    element('h3',title,draft)
    for(const item of group){
      const label=element('label',item.field,draft)
      if(pending(item)){
        action(label,'Answer question →',()=>{
          activate($('questionsTab'))
          questions.children[items.filter(pending).indexOf(item)].querySelector('input').focus()
        })
        continue
      }
      const edit=element('textarea','',label)
      edit.rows=2
      edit.value=item.value
      edit.onblur=()=>{
        if(!edit.value.trim()) edit.value=item.value
      }
      edit.oninput=()=>{
        if(!edit.value.trim()) return
        item.answer=''
        item.value=edit.value.trim()
        item.done=false
        const row=$('results').children[items.indexOf(item)]
        row.querySelector('input').value=item.value
        row.querySelector('small').textContent='Edited by you'
        updateTasks()
      }
    }
  }

  if(!open) questions.textContent='All decisions reviewed.'
  $('ask').disabled=!open
  $('count').textContent=open+' open question'+(open===1?'':'s')
  $('questionsTab').querySelector('span').textContent=open
  $('reviewTab').querySelector('span').textContent=items.length
}
function start(data){
  activate($('reviewTab'))
  render(data.map(i=>{
    const value=i.value || i.quote || ''
    return {...i,value,original:value,status:i.excluded?'Excluded':i.status}
  }))
}
$('run').onclick=()=>{
  if(!input.value.trim()) return input.focus()
  $('notice').textContent='Local rules · Verify the draft.'
  start(review(input.value))
}
$('sample').onclick=()=>{
  input.value="We need a bakery website with a menu and an enquiry form. No online payments for launch. We'll send the photos. Could we go live next Friday? Maybe add ordering later. Actually we need UPI on day one."
  input.dispatchEvent(new Event('input'))
  $('run').click()
}
input.oninput=()=>{
  activate($('reviewTab'))
  items=[]
  $('outputs').hidden=true
  $('results').textContent='Review the updated request to refresh findings.'
  $('count').textContent=''
}
async function copy(button,text){
  try{
    await navigator.clipboard.writeText(text)
    const old=button.textContent
    button.textContent='Copied ✓'
    setTimeout(()=>button.textContent=old,1500)
  }catch{prompt('Copy this text',text)}
}
$('brief').onclick=()=>copy($('brief'),items.map(i=>i.field+' · '+i.status+': '+(['Confirmed','Excluded'].includes(i.status)?i.value:'To be confirmed')).join('\n'))
$('ask').onclick=()=>copy($('ask'),items.filter(pending).map(questionFor).join('\n'))

$('ai').onclick=async()=>{
  const text=input.value
  if(!text.trim()) return input.focus()
  if(!confirm('Send the request above to OpenAI for analysis? Remove private details first.')) return
  $('ai').disabled=true
  $('notice').textContent='Reviewing with OpenAI…'
  try{
    const response=await fetch('/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})})
    if(response.status===503) throw Error('AI key missing on server. Use Review request for local analysis.')
    if(!response.ok) throw Error()
    const data=await response.json()
    if(text===input.value){
      start(data)
      $('notice').textContent='OpenAI draft · Check each quote before sharing.'
    }else $('notice').textContent='Request changed. Run again.'
  }catch(error){
    $('notice').textContent=error.message.startsWith('AI key')?error.message:'AI unavailable. Retry or run a local review.'
  }finally{$('ai').disabled=false}
}


input.addEventListener('input',()=>{
  $('length').textContent=input.value.length+' / 8,000'
  $('notice').textContent=''
})
$('clear').onclick=()=>{
  input.value=''
  input.dispatchEvent(new Event('input'))
  input.focus()
}


$('help').onclick=()=>$('guide').showModal()




function updateTasks(){
  const tasks=$('tasks'), seen=new Set()
  tasks.replaceChildren()
  for(const item of items){
    if(item.status==='Confirmed' && ['Deliverable','Features'].includes(item.field) && !seen.has(item.value)){
      seen.add(item.value)
      const label=element('label','',tasks)
      const box=document.createElement('input')
      box.type='checkbox'
      box.checked=!!item.done
      box.onchange=()=>{
        item.done=box.checked
        updateProgress()
      }
      label.append(box,item.value)
    }
  }

  updateProgress()

  if(!tasks.children.length) tasks.textContent='Confirm a deliverable or feature in Review to add it here.'
}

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
    function sync(){
      note.textContent = item.value!==item.original ? 'Edited by you' : ''
      if(!item.value.trim() && ['Confirmed','Excluded'].includes(item.status)){
        status.value=item.status='Missing'
      }
      status.className=item.status
      outputs()
    }
    edit.oninput=()=>{
      item.value=edit.value
      item.done=false
      sync()
    }
    status.onchange=()=>{
      item.status=status.value
      item.done=false
      sync()
    }
    sync()
  }
}
function outputs(){
  const tasks=$('tasks'), questions=$('questions')
  tasks.replaceChildren()
  questions.replaceChildren()
  const open=new Set(), seen=new Set()
  for(const item of items){
    if(item.status==='Confirmed' && ['Deliverable','Features'].includes(item.field)){
      if(seen.has(item.value)) continue
      seen.add(item.value)
      const label=element('label','',tasks)
      const box=document.createElement('input')
      box.type='checkbox'
      box.checked=!!item.done
      box.onchange=()=>item.done=box.checked
      label.append(box,item.value)
    }
    if(['Missing','Unclear'].includes(item.status)){
      open.add(item.question || prompts[item.field] || 'Could you clarify '+item.field+'?')
    }
  }
  for(const q of open) element('li',q,questions)
  if(!tasks.children.length) tasks.textContent='No confirmed deliverables yet.'
  if(!open.size) questions.textContent='All decisions reviewed.'
  $('count').textContent=open.size+' open questions'
}
function start(data){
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
$('ask').onclick=()=>copy($('ask'),Array.from($('questions').children,n=>n.textContent).join('\n'))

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

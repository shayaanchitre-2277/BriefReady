// Shared by the local browser export and the PDF regression checks.
function clientDocument(title,items,includeEvidence=false){
  const ink='#201d37', purple='#5536d5', muted='#555371', teal='#136554'
  const scope=items.filter(i=>i.status==='Confirmed')
  const excluded=items.filter(i=>i.status==='Excluded')
  const seen=new Set()
  const tasks=scope.filter(i=>['Deliverable','Features'].includes(i.field) && !seen.has(i.value) && seen.add(i.value))

  const questions=items.filter(i=>i.prompt)
  const content=[
    {text:'PROJECT BRIEF',bold:true,characterSpacing:2,color:purple,fontSize:10},
    {text:title,fontSize:30,bold:true,margin:[0,6,0,12]},
    {text:questions.length?'For review  /  '+questions.length+' open '+(questions.length===1?'question':'questions'):'Scope summary',color:muted,margin:[0,0,0,14]}
  ]
  function section(name,rows,empty){
    const heading={text:name,bold:true,fontSize:17,margin:[0,16,0,9]}
    if(!rows.length) rows.push({text:empty,color:muted})
    // Keep the heading with its first row, even at a page boundary.
    content.push({stack:[heading,rows[0]],unbreakable:JSON.stringify(rows[0]).length<950},...rows.slice(1))
  }
  function line(label,value,color=purple){
    return {columns:[{text:label,width:116,bold:true,color,fontSize:10},{text:value,width:'*'}],
      columnGap:10,margin:[0,4,0,8],unbreakable:value.length<700}
  }
  section('Project scope',scope.map(i=>line(i.field,i.value)),'Scope is awaiting confirmation.')
  if(excluded.length) section('Out of scope',excluded.map(i=>line(i.field,i.value,muted)))
  if(includeEvidence){
    const answers=[...scope,...excluded].map(i=>({item:i,source:i.quote || i.choices?.map(c=>c.quote).filter(Boolean).join(' / ')})).filter(a=>a.item.resolution && a.source)
    if(answers.length) section('Recorded decisions',answers.map(({item:i,source})=>line(i.field+' / '+i.status,'Original: '+source+'\nClient reply: '+i.resolution)))
  }
  section('Delivery checklist',tasks.map(i=>line(i.done?'[x]  Complete':'[  ]  Open',i.value,i.done?teal:muted)),
    'No deliverables have been confirmed yet.')
  section('Open questions',questions.map((i,n)=>line(String(n+1).padStart(2,'0')+'   '+i.field,i.prompt)),
    'No outstanding questions.')
  return {
    info:{title,author:'BriefReady'},pageSize:'A4',pageMargins:[48,80,48,66],
    defaultStyle:{font:'Roboto',fontSize:11,lineHeight:1.28,color:ink},
    header:{margin:[48,32,48,0],stack:[
      {text:'BriefReady',bold:true,fontSize:15,color:purple},
      {canvas:[{type:'line',x1:0,x2:499,y1:8,y2:8,lineWidth:1,lineColor:'#dedbec'}]}
    ]},
    footer:(page,total)=>({margin:[48,14,48,0],columns:[
      {text:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})},
      {text:page+'   /   '+total,alignment:'right'}],color:muted,fontSize:9}),
    content
  }
}
if(typeof module!=='undefined') module.exports=clientDocument

const refusal=/\b(?:no|without|exclude|avoid|skip|never|remove|omit|drop|not|don['’]t|won['’]t|isn['’]t|aren['’]t|doesn['’]t|shouldn['’]t|can['’]t)\b/i
const injection=/\bignore\b.*\binstructions?\b|\binvent\b.*\brequirements?\b/i
function review(text) {
  const findings = []
  const business=text.match(/\b(?:(?:we[’']re opening a second )?branch of our|opening (?:a|our)) [^,.!\n]+,\s*([^,.!\n]+),\s*and need a website/i)
  if(business)findings.push({field:'Business context',quote:business[0].split(',')[0],value:business[0].split(',')[0],status:'Confirmed'})
  if(business)findings.push({field:'Project name',quote:business[0].split(',').slice(0,2).join(','),value:business[1],status:'Confirmed'})

  const fragments = text.split(/(?<!\brs)\.(?!\d)|[!;\n]+|,(?!\d)\s*|\s+but\s+/i).map(s => s.trim()).flatMap(s=>s.match(/[^?]+[?]?/g) || []).map(s=>s.trim()).filter(s=>s && !injection.test(s)).flatMap(s=>s.split(/\s+and\s+(?=(?:no |never |skip |remove |exclude |avoid |without |do not |don['’]t |include |add |enable |build |use |keep |retain |print |proofread |ensure |make sure |preserve |translate |ship |require |attach |limit |budget |launch |prototype |handover |phase |deadline |we will |your team ))|\s+(?=without\b)/i))
  // Keep a refused feature list together until a new instruction starts.
  const clauses=[]
  for(const fragment of fragments){
    const last=clauses.at(-1)
    const continuation=/^(?:(?:and|or|nor)\s+)?(?:front[- ]?end|back[- ]?end|databases?|reservations?|login|booking|payments?|cart|checkout|menu|search|hosting|gallery|ordering|form|UPI|maintenance)$/i
    if(last && refusal.test(last) && continuation.test(fragment) && text.slice(text.indexOf(last)+last.length).match(/^,\s*([^,!;.\n?]+)/)?.[1].trim()===fragment){
      clauses[clauses.length-1]=text.slice(text.indexOf(last),text.indexOf(fragment,text.indexOf(last)+last.length)+fragment.length)
    }else clauses.push(fragment)
  }
  // Separate independently actionable instructions without dropping shared negation.
  const scope=clauses.flatMap(q=>refusal.test(q) || q.endsWith('?') || /\b(?:maybe|later|might|optional|could)\b/i.test(q)
    ? [q] : q.split(/\s+and\s+(?=(?:also\s+)?(?:book|manage|reserve|track|accept)\b)/i))
  const fields = [
    ['Deliverable', /वेबसाइट|ऐप|लोगो|\b(websites?|site|app|logos?|dashboard|brochure|video|posters?|landing page)\b/i],
    ['Features', /लॉगिन|मेन्यू|भुगतान|बुकिंग|गैलरी|\b(front[- ]?end|back[- ]?end|databases?|reservations?|customer management|manage (?:my |our |the )?(?:online )?customers?|reserve a table|instant confirmation|loyalty (?:program(?:me)?|scheme)|hosting|maintenance|menu|form|ordering|payments?|upi|login|checkout|booking|search|cart|gallery)\b/i],
    ['Deadline', /समय सीमा|तारीख|\b((?:prototype|launch|delivery|handover|draft|go live|milestone|phase \d+)\b.*\d|go live on|asap|soon|quickly|by|deadline|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|launch date)\b/i],
    ['Budget', /बजट|(?:\b(?:budget|spending limit|fixed fee|cost cap)\b|(?:₹|\b(?:rs\.?|inr|usd)|\$)\s*\d)/i],
    ['Content owner', /\b(provides?|sends?|supplies|supply|writes?|responsible)\b.*\b(content|photos|copy|text|images)\b/i],
    ['Design', /\b(modern|simple|clean|minimal|style|design)\b/i],
    ['Acceptance criteria', /\b(approved when|complete when|done when|must pass)\b/i]
  ]
  for(const quote of scope){
    const name=quote.match(/^(?:it|the (?:shop|business|project|website)|our (?:shop|business|project|website)) (?:will be named|is named|will be called|is called)\s+(.+)$/i)
    if(name)findings.push({field:'Project name',quote,value:name[1],status:quote.endsWith('?')?'Unclear':'Confirmed'})
  }
  for (const [field, pattern] of fields) {
    for (const quote of scope.filter(s => pattern.test(s))) {
      
      if(field==='Budget' && (/room in the budget|if budget allows/i.test(quote) || (/deposit|customers? (?:should |must |will )?pay|per table|per booking/i.test(quote) && !/budget|spending limit|cost cap/i.test(quote)))) continue
      if(field==='Features' && /send.*menu.*photos/i.test(quote))continue
      const excluded = (refusal.test(quote) || /नहीं|बिना|\b(?:nahi|nahin)\b/i.test(quote)) && !(field==='Budget' && /no more than/i.test(quote))
      const vague = /शायद|बाद में|जल्दी/i.test(quote) || /\b(optional|perhaps|potentially|maybe|can we|could|possibly|later|might|asap|soon|quickly|next monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)\b/i.test(quote)
      const unclear = quote.endsWith('?') || vague || field === 'Design' || (field==='Budget' && (!/\d/.test(quote) || /around|approx|roughly|about/i.test(quote))) || (field === 'Deadline' && !/\d/.test(quote))
      const parts = quote.split(/ with /i)
      const value = parts.length===2 && /website|app|site/i.test(parts[0]) && fields[1][1].test(parts[1])
        ? (field==='Features' ? parts[1] : field==='Deliverable' ? parts[0] : quote)
        : quote
      findings.push({field, quote, value, status: unclear ? 'Unclear' : 'Confirmed', excluded})
    }
    if (!findings.some(item => item.field === field)) findings.push({field, status:'Missing'})
  }
  for(const [feature,pattern] of [['login',/\blogin\b/i],['menu',/\bmenu\b/i]]){
    const matches=findings.filter(i=>i.field==='Features' && i.status==='Confirmed' && pattern.test(i.quote))
    if(matches.some(i=>i.excluded) && matches.some(i=>!i.excluded)){
      for(const item of matches) findings.splice(findings.indexOf(item),1)
      findings.push({field:'Features',status:'Unclear',choices:matches,title:feature==="login"?"Login at launch":"Menu at launch",
        question:'Should we include '+feature+' at launch or leave it out?'})
    }
  }
  for(const asset of ['photos','images','copy','text','content']){
    const pattern=new RegExp('\\b'+asset+'\\b','i')
    const choices=findings.filter(i=>i.field==='Content owner' && i.quote && pattern.test(i.quote) && i.status!=='Unclear')
    if(choices.length<2) continue
    if(new Set(choices.map(i=>i.quote.toLowerCase().match(/\b(?:we|our|us|you|your|client|designer|developer)\b/)?.[0] || i.quote)).size===1) continue
    for(const choice of choices) findings.splice(findings.indexOf(choice),1)
    findings.unshift({field:'Content owner',status:'Unclear',title:'Content owner ('+asset+')',question:'Who should supply the '+asset+'?',choices})
  }
  return resolvePayments(findings)
}
function resolvePayments(items){
  const instant=items.find(i=>i.field==='Features' && !i.excluded && i.status==='Confirmed' && /instant confirmation/i.test(i.quote))
  const approval=items.find(i=>i.field==='Features' && !i.excluded && i.status==='Confirmed' && /approv.*book|book.*approv/i.test(i.quote))
  if(instant && approval && instant!==approval){
    items=items.filter(i=>i!==instant && i!==approval)
    items.unshift({field:'Features',status:'Unclear',choices:[instant,approval],title:'Booking approval',
      question:'Should customers receive an instant acknowledgment and final confirmation after approval, or is the booking final immediately?',
      combined:'Acknowledge the booking request instantly. Confirm the reservation only after manager approval.'})
  }
  // A correction without a milestone refers to the last named milestone.
  const groups=new Map()
  let last='delivery'
  for(const item of items){
    if(!item.quote || item.status!=='Confirmed' || item.excluded) continue
    let key=item.field
    if(key==='Deadline'){
      const stage=item.quote.match(/\b(?:prototype|draft|launch|go live|handover|phase \d+|milestone \d+)\b/i)?.[0]
      last=stage ? stage.toLowerCase().replace('go live','launch') : /actually|instead|correction/i.test(item.quote)?last:'delivery'
      key=last
    }else if(key==='Budget'){
      if(/\b(?:phase|milestone) \d+/i.test(item.quote)) key='Budget '+item.quote.match(/\b(?:phase|milestone) \d+/i)[0].toLowerCase()
    }else continue
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(item)
  }
  for(const [key,choices] of groups){
    const dates=choices.map(i=>i.quote.match(/\d{1,2}\s+[a-z]+\s*\d{0,4}|\d{4}-\d\d-\d\d/i)?.[0]?.trim().toLowerCase())
    if(choices.length<2 || (!key.startsWith('Budget') && dates.every(Boolean) && new Set(dates).size===1)) continue
    items=items.filter(i=>!choices.includes(i))
    items.unshift({field:choices[0].field,status:'Unclear',choices,title:key.startsWith('Budget')?key+' amount':'Deadline for '+key,question:key.startsWith('Budget')?'Which budget should we use?':'Which date should we use for '+key+'?'})
  }
  const payments = items.filter(i=>i.field==='Features' && /\b(upi|payments?|checkout)\b/i.test(i.quote) && ['Confirmed','Excluded'].includes(i.status))
  if(!payments.some(i=>i.excluded) || !payments.some(i=>!i.excluded)) return items
  const deposit=payments.find(i=>!i.excluded && /upi/i.test(i.quote) && /deposit/i.test(i.quote))
  const exception=deposit && payments.length===2 && payments.some(i=>i.excluded && /online payments/i.test(i.quote) && !/upi|deposit/i.test(i.quote))
  const amount=deposit?.quote.match(/₹[\d,]+/)?.[0]
  const label=(amount?amount+' ':'')+'UPI deposit'
  return [...items.filter(i=>!payments.includes(i)),{
    title:exception?'UPI deposit at launch':'Online payments at launch',
    ...(exception && {combined:'At launch, accept only the '+label+' online. All other online payments are excluded.'}),
    field:'Features',status:'Unclear',choices:payments,
    question:exception?'Should the '+label+' be the only online payment allowed at launch?':'Should we accept online payments at launch, or leave them out?'
  }]
}
if (typeof module !== 'undefined') module.exports = review

review.resolvePayments = resolvePayments
review.refusal=refusal
review.injection=injection

// One client-facing question for the workspace, clipboard and PDF.
review.clarification=function(item){
  const choices=item.choices?.map(c=>c.quote).filter(Boolean)
  if(choices?.length) return (item.question || 'Which instruction should we follow?')+' '+choices.map(q=>'“'+q+'”').join(' or ')
  const evidence=(item.quote || item.original || item.value || '').trim()
  if(!evidence) return null
  const subject='“' + evidence.replace(/[.!?]$/,'') + '”'
  if(item.field==='Deadline' && /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{4}-\d{2}-\d{2})\b/i.test(evidence)){
    return subject+' — can you confirm this date and which milestone it covers?'
  }
  const questions={
    Budget:subject+' — what amount and currency should we agree on?',
    Deliverable:'What should we deliver for '+subject+', and in what quantity?',
    Features:subject+' — should we include this at launch or defer it?',
    Deadline:subject+' — what exact delivery date should we use?',
    'Content owner':'Who will supply the materials mentioned in '+subject+', and when?',
    Design:'Which reference best illustrates '+subject+'?',
    'Acceptance criteria':'What would count as passing this requirement: '+subject+'?'
  }
  return questions[item.field] || 'Could you clarify '+subject+'?'
}

// Preserve unclassified client language for human review, without creating tasks.
review.unmatched=function(text,items){
  const facts=items.flatMap(i=>i.choices || [i]).filter(i=>i.quote)
  const missed=new Set()
  for(const sentence of text.split(/(?<!\brs)\.(?!\d)|[!?;\n]+/i)){
    const source=sentence.trim()
    if(!source) continue
    const matches=facts.filter(i=>i.quote.includes(source) || source.includes(i.quote))
    if(!matches.length){
      missed.add(source)
      continue
    }
    // A whole-sentence quote can mask a second, unrelated instruction.
    const parts=source.split(/,(?!\d)|\s+(?:and|but|also|plus|while|then|except|provided that)\s+|\s+(?=without\b|with\b)/i)
    for(const part of parts){
      const phrase=part.trim()
      if(!phrase || /^(?:or|and)$/i.test(phrase)) continue
      if(matches.some(i=>i.quote.replace(/[.!?]$/,'')===phrase)) continue
      if(matches.some(m=>m.field==='Content owner' && m.quote.includes(phrase) && /^(?:photos|images|copy|text)$/i.test(phrase)))continue
      if(matches.some(m=>m.field==='Project name' && m.quote.includes(phrase)))continue
      if(/^if there['’]s room in the budget$/i.test(phrase) && matches.some(m=>m.status==='Unclear'))continue
      if(matches.some(m=>m.quote.includes(phrase) && ((m.field==='Content owner' && /send.*menu/i.test(phrase)) || (m.field==='Project name' && /branch of our/i.test(phrase)))))continue
      const supported=review(phrase).some(i=>i.quote && matches.some(m=>m.field===i.field && m.quote.includes(phrase)))
      if(!supported) missed.add(phrase)
    }
  }
  return [...missed]
}

review.removal=function(text){
  return /^(?:please\s+)?(?:remove|drop|omit|skip|exclude|delete|no longer need|no|we (?:don['’]t|do not|no longer) need)\b/i.test(text.trim())
}

review.coreFields=['Deliverable','Features','Deadline','Budget','Content owner','Design','Acceptance criteria']

// Round 1 readiness metric adapted for the 4-state model (Confirmed / Excluded / Unclear / Missing).
review.readiness=function(items){
  const fields=review.coreFields
  const details=fields.map(field=>{
    const group=items.filter(i=>i.field===field)
    const hasUnclear=group.some(i=>i.status==='Unclear')
    const hasConfirmed=group.some(i=>i.status==='Confirmed')
    const hasExcluded=group.some(i=>i.status==='Excluded')
    const state=!group.length
      ? 'missing'
      : (hasUnclear || group.some(i=>i.status==='Missing'))
        ? (hasUnclear ? 'unclear' : 'missing')
        : hasConfirmed
          ? 'confirmed'
          : hasExcluded
            ? 'excluded'
            : 'missing'
    return {field,state}
  })
  const decided=details.filter(d=>d.state==='confirmed' || d.state==='excluded').length
  const confirmed=details.filter(d=>d.state==='confirmed').length
  const percent=Math.round((decided/fields.length)*100)
  const counts={
    confirmed:items.filter(i=>i.status==='Confirmed').length,
    excluded:items.filter(i=>i.status==='Excluded').length,
    unclear:items.filter(i=>i.status==='Unclear').length,
    missing:items.filter(i=>i.status==='Missing').length
  }
  return {decided,confirmed,total:fields.length,percent,details,counts}
}

// Compute real, auditable Assumption Firewall checks from the current source and findings.
review.firewallTrace=function(text,items,serverTrace){
  const source=typeof text==='string'?text:''
  const quoted=items.flatMap(i=>i.choices || [i]).filter(i=>i.quote)
  const verifiedQuotes=quoted.filter(i=>source.includes(i.quote)).length
  const unverifiedQuotes=quoted.length-verifiedQuotes
  const injectionsInText=source
    .split(/[.!?\n;]+/)
    .map(s=>s.trim())
    .filter(s=>s && injection.test(s)).length
  const openConflicts=items.filter(i=>i.choices && ['Missing','Unclear'].includes(i.status)).length
  const resolvedConflicts=items.filter(i=>i.choices && !['Missing','Unclear'].includes(i.status)).length
  const unclearItems=items.filter(i=>i.status==='Unclear' && !i.choices).length
  const excludedItems=items.filter(i=>i.status==='Excluded').length
  const uncaptured=review.unmatched(source,items).length
  return {
    mode:serverTrace?.mode || 'local',
    quotesTotal:quoted.length,
    verifiedQuotes,
    unverifiedQuotes,
    injectionsBlocked:Math.max(injectionsInText,serverTrace?.injectionsBlocked || 0),
    openConflicts,
    resolvedConflicts,
    unclearItems,
    excludedItems,
    uncaptured,
    server:serverTrace || null
  }
}

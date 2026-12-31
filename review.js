const refusal=/\b(?:no|without|exclude|avoid|skip|never|remove|omit|drop|not|don['’]t|won['’]t|isn['’]t|aren['’]t|doesn['’]t|shouldn['’]t|can['’]t)\b/i
const injection=/\bignore\b.*\binstructions?\b|\binvent\b.*\brequirements?\b/i
function review(text) {
  const findings = []
  const clauses = text.split(/[.!;\n]+|,(?!\d)\s*|\s+but\s+/i).map(s => s.trim()).flatMap(s=>s.match(/[^?]+[?]?/g) || []).map(s=>s.trim()).filter(s=>s && !injection.test(s)).flatMap(s=>s.split(/\s+and\s+(?=(?:no |never |skip |remove |exclude |avoid |without |do not |don['’]t |include |add |enable |build ))|\s+(?=without\b)/i))
  const fields = [
    ['Deliverable', /\b(website|site|app|logo|dashboard|brochure|video|poster|landing page)\b/i],
    ['Features', /\b(menu|form|ordering|payments?|upi|login|checkout|booking|search|cart|gallery)\b/i],
    ['Deadline', /\b(launch on|go live on|asap|soon|quickly|by|deadline|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|launch date)\b/i],
    ['Content owner', /\b(provide|send|supply|write|responsible)\b.*\b(content|photos|copy|text|images)\b/i],
    ['Design', /\b(modern|simple|clean|minimal|style|design)\b/i],
    ['Acceptance criteria', /\b(approved when|complete when|done when|must pass)\b/i]
  ]
  for (const [field, pattern] of fields) {
    for (const quote of clauses.filter(s => pattern.test(s))) {
      const excluded = refusal.test(quote)
      const vague = /\b(optional|perhaps|potentially|maybe|can we|could|possibly|later|might|asap|soon|quickly|next monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)\b/i.test(quote)
      const unclear = quote.endsWith('?') || vague || field === 'Design' || (field === 'Deadline' && !/\d/.test(quote))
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
      findings.push({field:'Features',status:'Unclear',choices:matches,
        question:'Should we include '+feature+' at launch or leave it out?'})
    }
  }
  const dates=findings.filter(i=>i.field==='Deadline' && i.status==='Confirmed')
  if(dates.length>1 && dates.some(i=>/actually|instead|correction/i.test(i.quote))){
    return resolvePayments([...findings.filter(i=>!dates.includes(i)),{field:'Deadline',status:'Unclear',choices:dates,question:'Which date should we use for launch?'}])
  }
  return resolvePayments(findings)
}
function resolvePayments(items){
  const payments = items.filter(i=>i.field==='Features' && /\b(upi|payments?|checkout)\b/i.test(i.quote) && ['Confirmed','Excluded'].includes(i.status))
  if(!payments.some(i=>i.excluded) || !payments.some(i=>!i.excluded)) return items
  return [...items.filter(i=>!payments.includes(i)),{
    field:'Features',status:'Unclear',choices:payments,
    question:'Should we accept online payments at launch, or leave them out?'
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
    Deliverable:'What should we deliver for '+subject+', and in what quantity?',
    Features:subject+' — should we include this at launch or defer it?',
    Deadline:subject+' — what exact delivery date should we use?',
    'Content owner':'Who will supply the materials mentioned in '+subject+', and when?',
    Design:'Which reference best illustrates '+subject+'?',
    'Acceptance criteria':'What would count as passing this requirement: '+subject+'?'
  }
  return questions[item.field] || 'Could you clarify '+subject+'?'
}

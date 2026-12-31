function review(text) {
  const findings = []
  const clauses = text.split(/[.!?;\n]+|,\s+|\s+but\s+/i).map(s => s.trim()).filter(Boolean)
  const fields = [
    ['Deliverable', /\b(website|site|app|logo|dashboard|brochure|video|poster|landing page)\b/i],
    ['Features', /\b(menu|form|ordering|payments?|upi|login|checkout|booking|search|cart|gallery)\b/i],
    ['Deadline', /\b(asap|soon|quickly|by|deadline|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|launch date)\b/i],
    ['Content owner', /\b(provide|send|supply|write|responsible)\b.*\b(content|photos|copy|text|images)\b/i],
    ['Design', /\b(modern|simple|clean|minimal|style|design)\b/i],
    ['Acceptance criteria', /\b(approved when|complete when|done when|must pass)\b/i]
  ]
  for (const [field, pattern] of fields) {
    for (const quote of clauses.filter(s => pattern.test(s))) {
      const excluded = /\b(no|without|exclude|avoid|don't need)\b/i.test(quote)
      const vague = /\b(maybe|can we|could|possibly|later|might|asap|soon|quickly|next monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)\b/i.test(quote)
      const unclear = vague || field === 'Design' || (field === 'Deadline' && !/\d/.test(quote))
      const parts = quote.split(/ with /i)
      const value = parts.length===2 && /website|app|site/i.test(parts[0]) && fields[1][1].test(parts[1])
        ? (field==='Features' ? parts[1] : field==='Deliverable' ? parts[0] : quote)
        : quote
      findings.push({field, quote, value, status: unclear ? 'Unclear' : 'Confirmed', excluded})
    }
    if (!findings.some(item => item.field === field)) findings.push({field, status:'Missing'})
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

// One client-facing question for the workspace, clipboard and PDF.
review.clarification=function(item){
  const choices=item.choices?.map(c=>c.quote).filter(Boolean)
  if(choices?.length) return (item.question || 'Which instruction should we follow?')+' '+choices.map(q=>'“'+q+'”').join(' or ')
  const evidence=(item.quote || item.original || item.value || '').trim()
  if(!evidence) return null
  const subject='“' + evidence.replace(/[.!?]$/,'') + '”'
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

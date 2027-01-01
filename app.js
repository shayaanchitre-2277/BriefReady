const $ = id => document.getElementById(id)
const input = $('request')
const prompts = {
  Deliverable: 'What exactly should we deliver, and in what quantity?',
  Features: 'Which features must be available at launch?',
  Budget: 'What budget and currency should we plan for?',
  Deadline: 'What exact date should we plan for delivery?',
  'Content owner': 'Who will supply the copy and images, and when?',
  Design: 'Which visual references should we follow?',
  'Acceptance criteria': 'What checks must pass before you sign off?'
}
let items = []
function element(tag, text, parent) {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}
function action(parent, label, handler) {
  const button = element('button', label, parent)
  button.onclick = handler
  return button
}
function render(data) {

  reviewedSource = input.value
  items = data
  const changes = items.filter(i => i.revisionNote)
  const history = $('revisionSummary')
  history.replaceChildren()
  history.hidden = !changes.length
  if (changes.length) {
    element('summary', 'Revision at save · ' + changes.length + (changes.length === 1 ? ' change' : ' changes'), history)
    const list = element('ul', '', history)
    for (const item of changes) element('li', item.revisionNote, list)
    history.open = true
  }
  const missed = review.unmatched(input.value, items)
  let gap = $('notCaptured')
  if (!gap) {
    gap = document.createElement('details')
    gap.id = 'notCaptured'
    $('notice').after(gap)
  }
  gap.hidden = !missed.length
  gap.replaceChildren()
  if (missed.length) {
    element('summary', 'Not captured · Check ' + missed.length + ' source passage' + (missed.length === 1 ? '' : 's'), gap)
    const list = element('ul', '', gap)
    for (const phrase of missed) element('li', phrase, list)
    gap.open = true
  }
  if (matchMedia('(max-width: 700px)').matches && !restoring) (missed.length ? gap : $('results')).scrollIntoView({ block: 'start' })
  $('export').hidden = false
  const priority = i => i.choices ? 0 : i.status === 'Unclear' ? 1 : 2
  items.sort((a, b) => priority(a) - priority(b))
  $('results').replaceChildren()
  $('outputs').hidden = false
  for (const [index, item] of items.entries()) {
    const row = element('article', '', $('results'))
    const context = item.field + ' ' + (index + 1) + ' · ' + (item.quote || item.question || item.status)
    const status = element('select', '', row)
    status.setAttribute('aria-label', item.field + ' status · ' + context)
    for (const name of ['Confirmed', 'Unclear', 'Missing', 'Excluded']) {
      status.add(new Option(name, name, false, item.status === name))
    }
    row.setAttribute('aria-label', context)
    element('b', item.title || item.field, row)
    if (item.choices) {
      element('p', item.question || 'Which instruction should we follow?', row)
      function decide(value, excluded = false) {
        item.resolution = value
        item.answer = ''
        item.value = edit.value = value
        item.status = status.value = excluded ? 'Excluded' : 'Confirmed'
        item.done = false
        sync()
        saveProject()
      }
      for (const choice of item.choices) {
        const option = element('div', '', row)
        option.className = 'decision-option'
        option.setAttribute('role', 'group')
        option.setAttribute('aria-label', choice.quote)
        action(option, '“' + choice.quote + '”', () => {
          input.focus()
          const start = input.value.indexOf(choice.quote)
          if (start >= 0) input.setSelectionRange(start, start + choice.quote.length)
        }).className = 'quote'
        const choose = action(option, 'Use this decision', () => {
          if (!confirm('Use this decision? ' + choice.quote)) return
          decide(choice.quote, choice.excluded)
        })
        choose.className = 'choose-option'
        choose.setAttribute('aria-label', 'Use this decision: ' + choice.quote)
      }
      if (item.combined) {
        const panel = element('details', '', row)
        element('summary', 'Combine both options', panel)
        const draft = element('textarea', '', panel)
        draft.rows = 4
        draft.setAttribute('aria-label', 'Proposed agreement for ' + item.title)
        draft.value = item.combined
        const apply = action(panel, 'Confirm combined decision', () => {
          if (!draft.value.trim()) return
          decide(draft.value.trim())
          panel.open = false
          edit.focus()
        })
        draft.oninput = () => apply.disabled = !draft.value.trim()
      }
    }
    if (item.quote) {
      action(row, '“' + item.quote + '”', () => {
        input.focus()
        const start = input.value.indexOf(item.quote)
        input.setSelectionRange(start, start + item.quote.length)
      }).className = 'quote'
    }
    const edit = element('input', '', row)
    edit.placeholder = 'Add a decision or client answer'
    edit.value = item.value
    edit.setAttribute('aria-label', item.field + ' decision · ' + context)
    const note = element('small', '', row)
    function sync(refresh = true) {
      note.textContent = item.value !== item.original ? 'Edited by you' : ''
      if (!item.value.trim() && ['Confirmed', 'Excluded'].includes(item.status)) {
        status.value = item.status = 'Missing'
      }
      status.className = item.status
      if (refresh) outputs()
    }
    edit.oninput = () => {
      item.resolution = ''
      item.answer = ''
      if (item.value.trim().toLowerCase() !== edit.value.trim().toLowerCase()) item.done = false
      item.value = edit.value
      sync()
    }
    status.onchange = () => {
      item.status = status.value
      item.done = false
      sync()
    }
    sync(false)
  }

  outputs()
}
const tabs = Array.from(document.querySelectorAll('[role=tab]'))
function activate(tab) {
  if (!restoring && activeId) rememberTab(tab.id)
  for (const button of tabs) {
    const active = button === tab
    button.setAttribute('aria-selected', String(active))
    button.tabIndex = active ? 0 : -1
    $(button.getAttribute('aria-controls')).hidden = !active
  }
}
tabs.forEach((tab, index) => {
  tab.onclick = () => activate(tab)
  tab.onkeydown = event => {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const target = tabs[(next + tabs.length) % tabs.length]
    activate(target)
    target.focus()
  }
})
const pending = item => ['Missing', 'Unclear'].includes(item.status)
function questionFor(item) {
  return review.clarification(item) || prompts[item.field] || 'Could you clarify ' + item.field + '?'
}
function updateProgress() {
  const total = $('tasks').querySelectorAll('input').length
  const completed = $('tasks').querySelectorAll(':checked').length
  $('progress').hidden = !total
  $('progress').max = total || 1
  $('progress').value = completed
  $('tasksTab').querySelector('span').textContent = completed + '/' + total
  $('progress').setAttribute('aria-valuetext', completed + ' of ' + total + ' complete')
}
function renderQuality(openFirewall = false) {
  const outputsBox = $('outputs')
  const anchor = $('estimate')
  let readinessEl = $('readiness')
  if (!readinessEl) {
    readinessEl = document.createElement('section')
    readinessEl.id = 'readiness'
    readinessEl.setAttribute('aria-label', 'Brief readiness score')
    outputsBox.insertBefore(readinessEl, anchor)
  }
  let firewallEl = $('firewallTrace')
  if (!firewallEl) {
    firewallEl = document.createElement('details')
    firewallEl.id = 'firewallTrace'
    outputsBox.insertBefore(firewallEl, anchor)
  }
  const score = review.readiness(items)
  readinessEl.replaceChildren()
  const head = element('div', '', readinessEl)
  head.className = 'readiness-head'
  element('b', 'Brief readiness · ' + score.percent + '%', head)
  element('small', score.decided + '/' + score.total + ' core fields decided', head)
  const bar = document.createElement('progress')
  bar.max = score.total
  bar.value = score.decided
  bar.setAttribute('aria-label', 'Core fields decided')
  bar.setAttribute('aria-valuetext', score.percent + ' percent ready: ' + score.decided + ' of ' + score.total + ' core fields decided')
  readinessEl.append(bar)
  const pills = element('div', '', readinessEl)
  pills.className = 'readiness-pills'
  const symbols = { confirmed: '✓', excluded: '⊘', unclear: '?', missing: '—' }
  for (const { field, state } of score.details) {
    const pill = element('span', symbols[state] + ' ' + field, pills)
    pill.className = 'pill ' + state
  }
  const breakdown = element('small', score.counts.confirmed + ' confirmed · ' + score.counts.excluded + ' excluded · ' + score.counts.unclear + ' unclear · ' + score.counts.missing + ' missing', readinessEl)
  breakdown.className = 'readiness-counts'

  const trace = review.firewallTrace(input.value, items, lastServerTrace)
  const summaryParts = [
    trace.mode === 'gemini' ? 'Gemini + Firewall' : 'Local Firewall',
    trace.verifiedQuotes + '/' + trace.quotesTotal + ' quotes verified'
  ]
  if (trace.openConflicts) summaryParts.push(trace.openConflicts + ' conflict' + (trace.openConflicts === 1 ? '' : 's'))
  if (trace.injectionsBlocked) summaryParts.push(trace.injectionsBlocked + ' injection' + (trace.injectionsBlocked === 1 ? '' : 's') + ' blocked')
  if (trace.server?.downgraded) summaryParts.push(trace.server.downgraded + ' downgraded')
  if (trace.unclearItems) summaryParts.push(trace.unclearItems + ' unclear')
  if (trace.uncaptured) summaryParts.push(trace.uncaptured + ' uncaptured')

  const wasOpen = firewallEl.open
  firewallEl.replaceChildren()
  element('summary', 'Assumption Firewall · ' + summaryParts.join(' · '), firewallEl)
  const list = element('ul', '', firewallEl)
  element('li', trace.unverifiedQuotes
    ? '⚠ ' + trace.verifiedQuotes + ' of ' + trace.quotesTotal + ' source quotes matched verbatim (' + trace.unverifiedQuotes + ' unmatched — verify before sharing)'
    : '✓ ' + trace.verifiedQuotes + '/' + trace.quotesTotal + ' source quotes verified verbatim in the original message', list)
  if (trace.server) {
    const s = trace.server
    element('li', '✓ Gemini returned ' + s.rawCount + ' candidate item' + (s.rawCount === 1 ? '' : 's') + ' · all checked before display', list)
    if (s.downgraded) element('li', '⚠ ' + s.downgraded + ' AI claim' + (s.downgraded === 1 ? '' : 's') + ' downgraded to Unclear (vague, tentative, negated, duplicate, or undated)', list)
    if (s.restored) element('li', '✓ ' + s.restored + ' standalone command' + (s.restored === 1 ? '' : 's') + ' restored to Confirmed', list)
    if (s.recoveredLocal) element('li', '✓ ' + s.recoveredLocal + ' explicit deliverable, budget, or milestone date recovered by local rules', list)
  }
  element('li', trace.injectionsBlocked
    ? '✕ ' + trace.injectionsBlocked + ' prompt-injection instruction' + (trace.injectionsBlocked === 1 ? '' : 's') + ' blocked and excluded from the brief'
    : '✓ 0 prompt-injection instructions detected', list)
  element('li', trace.openConflicts
    ? '⚠ ' + trace.openConflicts + ' conflicting instruction group' + (trace.openConflicts === 1 ? '' : 's') + ' held for human approval'
    : trace.resolvedConflicts
      ? '✓ ' + trace.resolvedConflicts + ' conflict' + (trace.resolvedConflicts === 1 ? '' : 's') + ' resolved by reviewer'
      : '✓ 0 conflicting instruction groups detected', list)
  if (trace.unclearItems) element('li', '⚠ ' + trace.unclearItems + ' vague or tentative item' + (trace.unclearItems === 1 ? '' : 's') + ' kept as Unclear until confirmed', list)
  if (trace.excludedItems) element('li', '⊘ ' + trace.excludedItems + ' exclusion' + (trace.excludedItems === 1 ? '' : 's') + ' kept out of the delivery checklist', list)
  if (trace.uncaptured) element('li', '⚠ ' + trace.uncaptured + ' source passage' + (trace.uncaptured === 1 ? '' : 's') + ' not captured — review above before sharing', list)
  firewallEl.open = openFirewall || wasOpen || trace.injectionsBlocked > 0 || !!trace.server?.downgraded
}
function outputs() {
  const questions = $('questions'), draft = $('decisions')

  questions.replaceChildren()
  draft.replaceChildren()

  for (const [index, item] of items.entries()) {
    if (!pending(item)) continue
    const row = element('li', '', questions)
    const question = element('b', questionFor(item), row)
    question.id = 'prompt-' + index
    const answer = element('input', '', row)
    answer.setAttribute('aria-describedby', question.id)
    answer.placeholder = 'Record the client’s answer'
    answer.setAttribute('aria-label', item.field + ' answer ' + (index + 1))
    answer.value = item.answer || ''
    const confirmAnswer = action(row, 'Confirm answer', () => apply('Confirmed'))
    const exclude = action(row, 'Exclude', () => apply('Excluded'))
    for (const button of [confirmAnswer, exclude]) button.setAttribute('aria-describedby', question.id)
    function validateAnswer() {
      answer.setCustomValidity('')
      item.answer = answer.value
      confirmAnswer.disabled = exclude.disabled = !answer.value.trim()
    }
    answer.oninput = validateAnswer
    validateAnswer()
    function apply(status) {
      const reply = answer.value.trim()
      const short = /^(yes|no)[.!]?$/i.test(reply)
      if (short && (!item.quote || item.choices)) {
        answer.setCustomValidity('Please specify the decision, including which option you mean.')
        answer.reportValidity()
        return
      }
      if (short && /^no/i.test(reply)) status = 'Excluded'
      item.value = short ? (item.quote || item.field) + ' — ' + reply : reply
      item.resolution = reply
      item.status = status
      item.done = false
      render(items)
      saveProject()
      const remaining = questions.querySelectorAll('input')
      const target = remaining[Math.min(remaining.length - 1, position)] || $('questionsTab')
      target.focus()
    }
    const position = questions.children.length - 1
    if (item.choices) action(row, 'Compare instructions', () => {
      activate($('reviewTab'))
      $('results').children[index].querySelector('button').focus()
    })
  }
  updateTasks()
  const blockers = [...new Set(items.filter(i => pending(i) && (i.choices || ['Deliverable', 'Features', 'Budget', 'Deadline'].includes(i.field))).map(i => i.field))]
  $('estimate').hidden = !items.some(pending)
  $('estimate').textContent = blockers.length ? 'Before estimating, clarify: ' + blockers.join(', ') : 'Verify the remaining details before sharing an estimate.'
  renderQuality()
  const open = questions.children.length
  for (const [status, title] of [['Confirmed', 'In scope'], ['Excluded', 'Out of scope'], ['Pending', 'To be confirmed']]) {
    const group = items.filter(i => pending(i) ? status === 'Pending' : i.status === status)
    if (!group.length) continue
    element('h3', title, draft)
    for (const item of group) {
      const label = element('label', item.field, draft)
      const sourceQuote = item.quote || item.choices?.map(c => c.quote).filter(Boolean).join(' / ')
      if (item.resolution && sourceQuote) element('small', 'Original: ' + sourceQuote + ' · Client reply: ' + item.resolution, label)
      if (pending(item)) {
        action(label, 'Answer question →', () => {
          activate($('questionsTab'))
          questions.children[items.filter(pending).indexOf(item)].querySelector('input').focus()
        })
        continue
      }
      const edit = element('textarea', '', label)
      edit.rows = 2
      edit.value = item.value
      edit.onblur = () => {
        if (!edit.value.trim()) edit.value = item.value
      }
      edit.oninput = () => {
        if (!edit.value.trim()) return
        item.resolution = ''
        item.answer = ''
        if (item.value.trim().toLowerCase() !== edit.value.trim().toLowerCase()) item.done = false
        item.value = edit.value.trim()
        const row = $('results').children[items.indexOf(item)]
        row.querySelector('input').value = item.value
        row.querySelector('small').textContent = 'Edited by you'
        updateTasks()
      }
    }
  }

  if (!open) questions.textContent = 'All decisions reviewed.'
  $('ask').disabled = !open
  $('count').textContent = open + ' open question' + (open === 1 ? '' : 's')
  $('questionsTab').querySelector('span').textContent = open
  $('reviewTab').querySelector('span').textContent = items.length
}
let reviewedSource = ''
let priorWork = []
let lastServerTrace = null
function start(data, serverTrace = null) {
  const completed = [...priorWork, ...items].filter(i => i.done && i.status === 'Confirmed')
  priorWork = []
  lastServerTrace = serverTrace
  preserveReview()
  activate($('reviewTab'))
  render(data.map(i => {
    const value = i.value || i.quote || ''
    const done = completed.some(old => old.field === i.field && old.value === value)
    return { ...i, value, done, original: value, status: i.excluded ? 'Excluded' : i.status }
  }))
  if (serverTrace && $('firewallTrace')) $('firewallTrace').open = true
  saveProject()
  $('reviewTab').focus({ preventScroll: true })
}
$('run').onclick = () => {
  if (!input.value.trim()) return input.focus()
  $('notice').textContent = 'Local rules · Verify the draft.'
  recordReview('local')
  start(review(input.value))
}
$('sample').onclick = () => {
  if (input.value.trim() && !newProject()) return
  input.value = "We need a bakery website with a menu and an enquiry form. No online payments for launch. We'll send the photos. Could we go live next Friday? Maybe add ordering later. Actually we need UPI on day one."
  input.dispatchEvent(new Event('input'))
  $('run').click()
}
function preserveReview() {
  if (restoring || !items.length) return
  activeId = null
  const title = $('title')
  const base = (title.value.trim() || 'Untitled project').replace(/(?:\s*· Revision)+\s*$/i, '').trim() || 'Untitled project'
  title.value = base.slice(0, 69) + ' · Revision'
  $('notice').textContent = 'Previous review saved in Projects. Editing a new revision.'
}
input.oninput = () => {
  $('notice').textContent = ''
  if ($('revisionSummary')) $('revisionSummary').hidden = true
  $('notCaptured')?.remove()
  if (!restoring && items.some(i => i.done) && !confirm('Editing starts a revision. Only unchanged tasks keep their checkmarks. Continue?')) {
    input.value = reviewedSource
    return
  }
  preserveReview()
  activate($('reviewTab'))
  if (restoring) priorWork = []
  else if (items.length) priorWork = items
  items = []
  lastServerTrace = null
  $('readiness')?.remove()
  $('firewallTrace')?.remove()
  $('export').hidden = true
  $('pdfStatus').textContent = ''
  $('outputs').hidden = true
  $('results').textContent = 'Review the updated request to refresh findings.'
  $('count').textContent = ''
}
async function copy(button, text) {
  try {
    await navigator.clipboard.writeText(text)
    const old = button.textContent
    button.textContent = 'Copied ✓'
    setTimeout(() => button.textContent = old, 1500)
  } catch { prompt('Copy this text', text) }
}
$('brief').onclick = () => copy($('brief'), items.map(i => i.field + ' · ' + i.status + ': ' + (['Confirmed', 'Excluded'].includes(i.status) ? i.value : 'To be confirmed · ' + questionFor(i))).join('\n'))
$('ask').onclick = () => copy($('ask'), items.filter(pending).map(questionFor).join('\n'))

$('ai').onclick = async () => {
  const requestVersion = version
  const text = input.value
  if (!text.trim()) return input.focus()
  if (!confirm('Send the request above to Gemini for analysis? Free-tier inputs may be used for training. Use synthetic or public data only.')) return
  $('ai').disabled = true
  $('notice').textContent = 'Reviewing with Gemini…'
  try {
    const response = await fetch('/review', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ text }) })
    if (response.status === 429) throw Error('AI quota reached. Use local review.')
    if (response.status === 503) throw Error('AI key missing on server. Use Review request for local analysis.')
    if (!response.ok) throw Error()
    const data = await response.json()
    let serverTrace = null
    try { const header = response.headers.get('X-Firewall-Trace'); if (header) serverTrace = JSON.parse(header) } catch { }
    if (requestVersion !== version) return
    if (text === input.value) {
      recordReview('Gemini')
      start(data, serverTrace)
      $('notice').textContent = 'Gemini draft · Check each quote before sharing.'
    } else $('notice').textContent = 'Request changed. Run again.'
  } catch (error) {
    if (version !== requestVersion) return
    $('notice').textContent = error.message.startsWith('AI ') ? error.message : 'AI unavailable. Retry or run a local review.'
  } finally { $('ai').disabled = false }
}


input.addEventListener('input', () => {
  $('length').textContent = input.value.length + ' / 8,000'
})
$('help').onclick = () => $('guide').showModal()




function updateTasks() {
  const tasks = $('tasks'), seen = new Set()
  tasks.replaceChildren()
  for (const item of items) {
    if (item.status === 'Confirmed' && ['Deliverable', 'Features'].includes(item.field) && !seen.has(item.value)) {
      seen.add(item.value)
      const label = element('label', '', tasks)
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = !!item.done
      box.onchange = () => {
        item.done = box.checked
        updateProgress()
      }
      label.append(box, item.value)
    }
  }

  updateProgress()

  if (!tasks.children.length) tasks.textContent = 'Confirm a deliverable or feature in Review to add it here.'
}

// One record per project keeps a keystroke from rewriting the entire library.
// Shared-device sessions use a separate disposable store; legacy data is never migrated or cleared.
let projectStore = localStorage
function temporaryStore() {
  const store = Object.create(null)
  for (const [key, value] of Object.entries({
    setItem(k, v) { store[k] = String(v) },
    getItem(k) { return store[k] ?? null },
    removeItem(k) { delete store[k] }
  })) Object.defineProperty(store, key, { value })
  return store
}
const prefix = 'briefready:project:1:'
const currentKey = 'briefready:current:1'
const welcome = $('results').cloneNode(true)
let activeId = null
let restoring = false
let version = 0
function failure() {
  $('saved').textContent = 'Not saved · Copy your work'
  $('saved').classList.add('warning')
}
function rememberTab(tab) {
  try {
    projectStore.setItem(currentKey, JSON.stringify({ id: activeId, tab }))
  } catch { failure() }
}
let localOwner = ''
function changeWorkspace(user) {
  localOwner = user
  loadProject(null)
  historyList()
}
function readProject(id) {
  const owner = JSON.parse(projectStore.getItem('briefready:sync:' + id) || 'null')?.uid
  if (owner && owner !== localOwner) return null
  const project = JSON.parse(projectStore.getItem(prefix + id))
  if (!project || typeof project.text !== 'string' || !Array.isArray(project.items)) return null
  return project
}
function saveProject() {
  if (restoring) return
  version++
  if (!activeId && !input.value.trim() && !$('title').value.trim()) return
  activeId ||= crypto.randomUUID()
  const tab = tabs.find(t => t.getAttribute('aria-selected') === 'true').id
  const project = { id: activeId, title: $('title').value, text: input.value, items, tab, firewall: lastServerTrace, updated: Date.now() }
  try {
    projectStore.setItem(prefix + activeId, JSON.stringify(project))
    window.dispatchEvent(new CustomEvent("brief-saved", { detail: activeId }))
    $('saved').classList.remove('warning')
    $('saved').textContent = 'Saved locally'
    rememberTab(tab)
  } catch { failure() }
}
function loadProject(project, tab) {
  restoring = true
  version++
  activeId = project?.id || null
  $('title').value = project?.title || ''
  input.value = project?.text || ''
  input.dispatchEvent(new Event('input'))
  lastServerTrace = project?.firewall || null
  if (project?.items.length) {
    render(project.items)
    activate(tabs.find(t => t.id === (tab || project.tab)) || tabs[0])
  } else if (!input.value) {
    $('results').replaceChildren(...welcome.cloneNode(true).childNodes)
    for (const name of ['decisions', 'questions', 'tasks']) $(name).replaceChildren()
  }
  restoring = false
  $('saved').textContent = project ? 'Saved locally' : 'Local autosave'
  $('saved').classList.remove('warning')
  rememberTab(tabs.find(t => t.getAttribute('aria-selected') === 'true').id)
}
function newProject() {
  if ($('saved').classList.contains('warning') && !confirm('This draft could not be saved. Leave it anyway?')) return false
  loadProject(null)
  input.focus()
  return true
}
function historyList() {
  const list = $('recent')
  list.replaceChildren()
  const projects = []
  try {
    for (const key of Object.keys(projectStore).filter(k => k.startsWith(prefix))) {
      const project = readProject(key.slice(prefix.length))
      if (project) projects.push(project)
    }
  } catch {
    element('p', 'Some projects could not be read. Check browser storage.', list)
    failure()
    return
  }
  projects.sort((a, b) => b.updated - a.updated)
  if (!projects.length) element('p', 'Start typing a request to save your first project.', list)
  for (const project of projects) {
    const row = element('div', '', list)
    row.className = 'project'
    const name = project.title.trim() || project.text.trim().slice(0, 64) || 'Untitled project'
    row.setAttribute('role', 'group')
    row.setAttribute('aria-label', name)
    const open = action(row, name, () => {
      if ($('saved').classList.contains('warning') && !confirm('Leave the unsaved draft?')) return
      $('library').close()
      loadProject(project)
      $('title').focus()
    })
    const count = project.items.filter(pending).length
    const work = new Map()
    for (const item of project.items) {
      if (item.status === 'Confirmed' && ['Deliverable', 'Features'].includes(item.field) && !work.has(item.value)) work.set(item.value, !!item.done)
    }
    const progress = work.size ? ' · ' + [...work.values()].filter(Boolean).length + '/' + work.size + ' tasks done' : ''
    const summary = project.items.length ? count + ' unresolved' + progress : 'Draft'
    element('small', (project.id === activeId ? 'Current · ' : '') + summary + ' · ' + new Date(project.updated).toLocaleString(), open)
    const deleteButton = action(row, 'Delete', () => {
      if (!confirm('Permanently delete “' + name + '” from this browser?')) return
      try {
        projectStore.removeItem(prefix + project.id)
        if (activeId === project.id) loadProject(null)
        historyList()
      } catch { failure() }
    })
    deleteButton.setAttribute('aria-label', 'Delete ' + name + ' · ' + summary + ' · ' + new Date(project.updated).toLocaleString())
  }
}
$('history').onclick = () => {
  historyList()
  $('library').showModal()
}
$('new').onclick = newProject
$('clear').onclick = newProject
document.querySelector('main').addEventListener('input', saveProject)
document.querySelector('main').addEventListener('change', saveProject)
try {
  const last = JSON.parse(projectStore.getItem(currentKey))
  if (last?.id && readProject(last.id)) loadProject(readProject(last.id), last.tab)
} catch { failure() }

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
}
$('export').onclick = async () => {
  const button = $('export')
  const title = $('title').value.replace(/(?:\s*· Revision)+\s*$/i, '').trim().replace(/^Untitled project$/i, '') || 'Project brief'
  const snapshot = items.map(i => ({ ...i, prompt: pending(i) ? questionFor(i) : null }))
  if (snapshot.some(i => ['Confirmed', 'Excluded'].includes(i.status) && !i.value.trim())) {
    $('pdfStatus').textContent = 'Fill in empty decisions before exporting.'
    return
  }
  button.disabled = true
  $('pdfStatus').textContent = 'Preparing PDF…'
  try {
    if (!window.pdfMake) await loadScript('pdfmake.min.js')
    if (!window.pdfMake.vfs) await loadScript('vfs_fonts.js')
    const includeEvidence = snapshot.some(i => i.resolution && (i.quote || i.choices?.some(c => c.quote))) && confirm('Include original client quotes alongside recorded answers in this PDF? Cancel exports the decisions only.')
    const documentSpec = clientDocument(title, snapshot, includeEvidence)
    if (/[\u0900-\u097f₹]/.test(JSON.stringify(documentSpec))) {
      const fontName = 'NotoDev-Regular.ttf'
      if (!window.pdfMake.fonts?.NotoDev) {
        const response = await fetch(fontName)
        if (!response.ok) throw Error('Missing Devanagari font')
        const bytes = new Uint8Array(await response.arrayBuffer())
        let binary = ''
        for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
        window.pdfMake.addVirtualFileSystem({ [fontName]: btoa(binary) })
      }
      window.pdfMake.addFonts({ NotoDev: { normal: fontName, bold: fontName, italics: fontName, bolditalics: fontName } })
      documentSpec.defaultStyle.font = 'NotoDev'
    }
    const filename = title.replace(/[<>:"/\\|?*]/g, '-') + ' - Brief.pdf'
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error()), 30000)
      window.pdfMake.createPdf(documentSpec).download(filename, () => {
        clearTimeout(timeout)
        resolve()
      })
    })
    $('pdfStatus').textContent = 'PDF ready'
  } catch {
    $('pdfStatus').textContent = 'Export failed. Check your connection and retry.'
  } finally { button.disabled = false }
}


// Compare against the saved review. Only explicit approvals change a decision.
const changeDialog = $('change')
$('changes').onclick = () => {
  $('extra').value = ''
  $('diff').replaceChildren()
  $('changeStatus').textContent = ''
  changeDialog.showModal()
}
$('dismiss').onclick = () => changeDialog.close()
$('extra').oninput = () => {
  $('diff').replaceChildren()
  $('changeStatus').textContent = ''
}
$('exampleChange').onclick = () => {
  $('extra').value = 'Add a photo gallery.\nLaunch by 15 March 2027.\nMaybe add login later.'
  $('compare').click()
}
$('compare').onclick = () => {
  const diff = $('diff')
  diff.replaceChildren()
  const message = $('extra').value.trim()
  if (!message) return $('extra').focus()
  const lines = [...new Set(message.split(/\n/).map(line => line.trim()).filter(Boolean))]
  if (lines.length > 16 || input.value.length + message.length + 2 > 8000) {
    $('changeStatus').textContent = 'Use up to 16 lines and 8,000 combined characters.'
    return
  }
  $('changeStatus').textContent = ''
  const rows = []
  for (const quote of lines) {
    const card = element('div', '', diff)
    card.className = 'delta'
    const match = review(quote).find(i => i.quote)
    const existing = items.find(i => [i.quote, i.value].includes(quote))
    const same = existing && !pending(existing)
    element('small', same ? 'Already reviewed' : match?.status === 'Confirmed' ? 'Proposed change' : 'Needs clarification', card)
    element('strong', quote, card)
    if (same) continue
    const field = element('select', '', card)
    element('label', 'Category', card).append(field)
    field.setAttribute('aria-label', 'Category for ' + quote)
    for (const name of Object.keys(prompts)) field.add(new Option(name, name))
    field.value = existing?.field || match?.field || 'Features'
    const target = element('select', '', card)
    element('label', 'Previous decision', card).append(target)
    target.setAttribute('aria-label', 'Previous decision for ' + quote)
    function refresh() {
      target.replaceChildren(new Option('Keep existing decisions · Add separately', ''))
      items.forEach((item, index) => {
        if (item.field !== field.value) return
        const evidence = item.value || item.quote || item.choices?.map(c => c.quote).join(' / ') || item.status
        target.add(new Option('Replace: ' + evidence, String(index)))
      })
    }
    refresh()
    if (existing) target.value = String(items.indexOf(existing))
    const decision = element('select', '', card)
    element('label', 'Client decision', card).append(decision)
    decision.setAttribute('aria-label', 'Decision for ' + quote)
    decision.add(new Option('Ask client first', 'Unclear'))
    decision.add(new Option('Approved by client', 'Confirmed'))
    decision.add(new Option('Exclude from scope', 'Excluded'))
    if (review.refusal.test(quote) || review.removal(quote)) decision.options[1].disabled = true
    const retained = element('label', 'Work to keep from the replaced decision (leave blank for full removal)', card)
    const keep = element('input', '', retained)
    keep.placeholder = 'Example: Keep the menu'
    retained.hidden = true
    if (review.removal(quote)) {
      target.options[0].text = 'Select the decision being removed'
      element('small', 'Choose the original decision and exclude the removed work. You can keep part of a combined task.', card)
    }
    function showRetained() {
      retained.hidden = !(review.removal(quote) && decision.value === 'Excluded' && target.value !== '')
    }
    target.onchange = () => { keep.value = ''; showRetained() }
    decision.onchange = showRetained
    field.onchange = () => { refresh(); keep.value = ''; showRetained() }
    rows.push({ quote, field, target, decision, keep, retained })
    card.onchange = () => $('changeStatus').textContent = ''
  }
  if (!rows.length) return
  action(diff, 'Copy change request', button => {
    const lines = rows.map(({ quote, target, decision, keep, retained }) => {
      const old = items[target.value]
      return (old ? 'Replace “' + target.selectedOptions[0].text.replace('Replace: ', '') + '” with ' : 'Add ') + '“' + quote + '” (' + decision.selectedOptions[0].text + ')' + (!retained.hidden && keep.value.trim() ? ' · Keep: ' + keep.value.trim() : '')
    })
    copy(button, ['Please verify these scope changes before we proceed:', ...lines, 'Does this affect our agreed price or delivery date?'].join('\n'))
  })
  action(diff, 'Save new revision', () => {
    const next = structuredClone(items)
    for (const item of next) delete item.revisionNote
    const used = new Set()
    for (const { quote, field, target, decision, keep, retained } of rows) {
      const previous = items[target.value]
      if (review.removal(quote) && decision.value === 'Excluded' && (!previous || previous.status !== 'Confirmed')) {
        $('changeStatus').textContent = 'Select the approved decision this removal replaces. The original stays in Projects.'
        return
      }
      if (previous && used.has(previous)) {
        $('changeStatus').textContent = 'Choose a different decision for each replacement.'
        return
      }
      if (decision.value === 'Confirmed' && (review.refusal.test(quote) || review.removal(quote))) {
        $('changeStatus').textContent = 'This sounds like a removal. Choose Exclude from scope or ask the client first.'
        return
      }
      const entry = { field: field.value, quote, value: quote, original: quote, status: decision.value, done: false }
      const oldScope = previous?.value || previous?.choices?.map(c => c.quote).join(' / ') || previous?.status
      const change = pending(entry) ? 'Open' : entry.status === 'Excluded' ? 'Excluded' : previous ? 'Replaced' : 'Added'
      entry.revisionNote = change + ' · ' + (previous ? oldScope + ' → ' : '') + quote
      if (previous) {
        used.add(previous)
        if (pending(entry) && !pending(previous)) {
          $('changeStatus').textContent = 'Keep the original decision until the client approves its replacement.'
          return
        }
        if (!retained.hidden && keep.value.trim()) {
          next.push({ ...entry, revisionNote: 'Retained · ' + keep.value.trim(), value: keep.value.trim(), original: previous.value, status: 'Confirmed', quote: previous.quote || previous.value })
        }
        next[Number(target.value)] = entry
      } else {
        const missing = next.findIndex(i => i.field === entry.field && i.status === 'Missing' && !i.answer && !i.value)
        if (missing < 0) next.push(entry)
        else next[missing] = entry
      }
    }
    if ($('saved').classList.contains('warning')) {
      $('changeStatus').textContent = 'Restore browser storage before creating a revision.'
      return
    }
    const original = activeId
    const title = $('title').value
    const source = input.value
    preserveReview()
    input.value = source + '\n\n' + message
    $('length').textContent = input.value.length + ' / 8,000'
    activate($('reviewTab'))
    const before = items
    const beforeTrace = lastServerTrace
    lastServerTrace = null
    render(next)
    saveProject()
    if ($('saved').classList.contains('warning')) {
      activeId = original
      $('title').value = title
      input.value = source
      $('length').textContent = source.length + ' / 8,000'
      lastServerTrace = beforeTrace
      render(before)
      $('changeStatus').textContent = 'Storage full. Revision could not be saved.'
      return
    }
    changeDialog.close()
    $('pdfStatus').textContent = ''
    activate($('tasksTab'))
    $('tasksTab').focus()
  }).className = 'applyChange'
}

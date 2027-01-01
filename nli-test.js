/**
 * Standalone Local Hugging Face NLI Semantic Checker Prototype
 *
 * Runs a small quantized DeBERTa NLI model LOCALLY in Node.js via
 * @huggingface/transformers — 100% free, no credit card, no HF_TOKEN needed.
 *
 * Does NOT modify the live BriefReady app or package.json.
 *
 * Setup (one time, without touching Render's package.json):
 *   npm install --no-save @huggingface/transformers
 *
 * Run:
 *   node --use-system-ca nli-test.js
 *
 * Optional env var:
 *   HF_NLI_MODEL=Xenova/nli-deberta-v3-small
 */

const path = require('node:path')
const review = require('./review')

const MODEL = process.env.HF_NLI_MODEL || 'Xenova/nli-deberta-v3-small'
const CACHE_DIR = path.join(__dirname, '.hf-cache')

const TEST_PAIRS = [
  {
    id: 'paraphrased-payment',
    kind: 'Paraphrased payment conflict',
    premise: 'Customers should pay everything in cash when the order is delivered.',
    hypothesis: 'Take a 50% advance payment online before baking starts.',
    expected: 'contradiction'
  },
  {
    id: 'paraphrased-scope',
    kind: 'Paraphrased static vs. admin conflict',
    premise: 'Keep it strictly static pages with no backend or admin panel.',
    hypothesis: 'Our staff need a login dashboard to edit prices every morning.',
    expected: 'contradiction'
  },
  {
    id: 'paraphrased-deadline',
    kind: 'Paraphrased deadline conflict',
    premise: 'The site must go live before Diwali.',
    hypothesis: 'We are fine pushing the launch to next quarter.',
    expected: 'contradiction'
  },
  {
    id: 'valid-entailment',
    kind: 'Quote supports claim',
    premise: 'Our budget is strictly capped at ₹40,000 for phase one.',
    hypothesis: 'The client set a maximum spending limit of ₹40,000.',
    expected: 'entailment'
  },
  {
    id: 'misread-quote',
    kind: 'Verbatim quote misread as launch requirement',
    premise: 'We are considering adding a blog next year if sales grow.',
    hypothesis: 'A blog must be built and launched on day one.',
    expected: 'contradiction'
  },
  {
    id: 'unrelated-neutral',
    kind: 'Unrelated sentences (should not false-flag)',
    premise: 'We will send the bakery photos by Friday.',
    hypothesis: 'Use warm cream and brown colors for the homepage.',
    expected: 'neutral'
  }
]

function normalizeLabel(label) {
  const l = String(label || '').toLowerCase()
  if (l.includes('contradict')) return 'contradiction'
  if (l.includes('entail')) return 'entailment'
  if (l.includes('neutral')) return 'neutral'
  return l
}

function regexCaughtConflict(pair) {
  const items = review(`${pair.premise} ${pair.hypothesis}`)
  return items.some(i => i.choices && i.status === 'Unclear')
}

async function main() {
  let transformers
  try {
    transformers = await import('@huggingface/transformers')
  } catch {
    console.error('\nMissing @huggingface/transformers.')
    console.error('Install it without modifying package.json:')
    console.error('  npm install --no-save @huggingface/transformers')
    console.error('Then re-run:')
    console.error('  node --use-system-ca nli-test.js\n')
    process.exitCode = 1
    return
  }

  // Keep all downloaded model weights on E: drive inside this repo (gitignored).
  transformers.env.cacheDir = CACHE_DIR
  console.log(`\n=== Local Hugging Face NLI Semantic Check Prototype ===`)
  console.log(`Model: ${MODEL} (quantized q8, local ONNX — no API key / no card)`)
  console.log(`Cache dir: ${CACHE_DIR}`)
  console.log('Loading model (first run downloads weights once)...\n')

  const classifier = await transformers.pipeline('text-classification', MODEL, {
    dtype: 'q8'
  })

  let nliPassed = 0
  let regexConflictsCaught = 0
  let nliConflictsCaught = 0
  const expectedConflicts = TEST_PAIRS.filter(p => p.expected === 'contradiction').length
  const rows = []

  for (const pair of TEST_PAIRS) {
    const start = Date.now()
    const output = await classifier(pair.premise, { text_pair: pair.hypothesis, top_k: 3 })
    const ms = Date.now() - start
    const ranked = (Array.isArray(output) ? output : [output])
      .map(s => ({ label: normalizeLabel(s.label), score: Number(s.score) }))
      .sort((a, b) => b.score - a.score)
    const top = ranked[0]
    const ok = top.label === pair.expected
    if (ok) nliPassed++

    const regexConflict = regexCaughtConflict(pair)
    if (pair.expected === 'contradiction') {
      if (regexConflict) regexConflictsCaught++
      if (top.label === 'contradiction') nliConflictsCaught++
    }

    rows.push({
      Case: pair.id,
      Expected: pair.expected,
      'Local NLI': `${top.label} (${(top.score * 100).toFixed(1)}%)`,
      Time: `${ms}ms`,
      'NLI OK': ok ? '✓' : '✕',
      'Regex Caught': pair.expected === 'contradiction' ? (regexConflict ? '✓' : '—') : 'n/a'
    })
  }

  console.table(rows)
  console.log(`\nOverall Local NLI accuracy: ${nliPassed}/${TEST_PAIRS.length}`)
  console.log(`Contradictions caught — Regex rules: ${regexConflictsCaught}/${expectedConflicts} | Local DeBERTa NLI: ${nliConflictsCaught}/${expectedConflicts}\n`)
}

main().catch(err => {
  console.error('\nNLI test failed:', err.message)
  process.exitCode = 1
})

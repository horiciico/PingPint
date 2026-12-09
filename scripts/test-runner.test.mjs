import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { parseArgs, readLine, summary, failureLines, newSuite, fit } from './test-runner.mjs'

const feed = (suite, text) => {
  for (const line of text.split('\n')) readLine(suite, line)
  return suite
}

test('--open is accepted with and without the "--" that npm needs', () => {
  assert.equal(parseArgs([], {}).open, false)
  assert.equal(parseArgs(['--open'], {}).open, true)
  assert.equal(parseArgs([], { npm_config_open: 'true' }).open, true)
})

test('an unknown argument is refused instead of silently running everything', () => {
  assert.throws(() => parseArgs(['--opne'], {}), /Unknown argument: --opne/)
})

test('reads the test count and coverage from Vitest output', () => {
  const suite = feed(newSuite('web', 'Web tests'), '\x1b[2m      Tests \x1b[22m 61 passed (61)\nAll files          |     100 |    91.05 |     100 |     100 |')
  assert.equal(summary(suite), '61 passed, coverage 91.05%')
})

test('counts failed Vitest tests', () => {
  const suite = feed(newSuite('web', 'Web tests'), '      Tests  1 failed | 60 passed (61)')
  assert.equal(summary(suite), '60 passed, 1 failed')
})

test('follows Playwright progress line by line', () => {
  const suite = feed(newSuite('e2e', 'E2E'), 'Running 16 tests using 1 worker\n  ✓   1 [journeys] › a.spec.ts:4:1 › one (1s)\n  ✘   2 [journeys] › a.spec.ts:9:1 › two (1s)')
  assert.equal(summary(suite), '2/16 run, 1 failed')
})

test('picks the lines that explain a failure', () => {
  const suite = feed(
    newSuite('lint', 'Lint'),
    "> eslint .\n/app/apps/web/src/a.ts\n  3:7  error  'x' is never used  no-unused-vars\nnpm error code 1",
  )
  assert.deepEqual(failureLines(suite), ["3:7  error  'x' is never used  no-unused-vars"])
})

test('falls back to the last output when no line looks like an error', () => {
  const suite = feed(newSuite('setup', 'Setup'), 'one\ntwo\nCannot connect to the Docker daemon')
  assert.equal(failureLines(suite).at(-1), 'Cannot connect to the Docker daemon')
})

// The table is redrawn by moving the cursor up, which only works if it never wraps or scrolls.
const table = ['title', '', 'lint', 'types', 'web', '']
const plain = (line) => line.replace(/\x1b\[[0-9;]*m/g, '')

test('leaves a table that fits as it is', () => {
  assert.deepEqual(fit(table, 80, 24), table)
})

test('cuts lines that would wrap, not counting colour codes', () => {
  const [long, coloured] = fit(['abcdefghijklmnop', '\x1b[32mPASS\x1b[0m ok'], 10, 24)
  assert.equal(plain(long), 'abcdefgh…')
  assert.equal(coloured, '\x1b[32mPASS\x1b[0m ok')
  assert.equal(plain(fit(['\x1b[32mabcdefghijklmnop\x1b[0m'], 10, 24)[0]), 'abcdefgh…')
})

test('drops the blank lines, then the title, in a short panel', () => {
  assert.deepEqual(fit(table, 80, 6), ['title', 'lint', 'types', 'web'])
  assert.deepEqual(fit(table, 80, 4), ['lint', 'types', 'web'])
})

test('keeps only the last rows when even those do not fit', () => {
  assert.deepEqual(fit(table, 80, 3), ['types', 'web'])
})

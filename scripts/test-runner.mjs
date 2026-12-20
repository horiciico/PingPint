#!/usr/bin/env node
/**
 * Runs every check of the project with a live status table (D-025). Needs Node and Docker;
 * the checks themselves run in the same containers as in CI.
 *
 *   npm test               lint, type check, tests with coverage, then the browser tests
 *   npm test -- --open     the same without the browser tests, then Playwright's window
 *                          in your browser (also: npm run test:open)
 *
 * Full output of each step: output/test-logs/<step>.log
 */
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '..')
const LOGS = join(ROOT, 'output', 'test-logs')
const UI_URL = 'http://localhost:8077'

/** Throwaway values for the browser tests only (the same as the e2e job in .github/workflows/ci.yml). */
export const E2E_ENV = {
  POSTGRES_USER: 'e2e',
  POSTGRES_PASSWORD: 'e2e-only',
  POSTGRES_DB: 'pingpint_e2e',
  JWT_SECRET: 'e2e-only-secret',
  ADMIN_EMAIL: 'admin@e2e.invalid',
  ADMIN_PASSWORD: 'E2e-Password-1',
  ADMIN_USERNAME: 'e2e-admin',
}

const CI = ['compose', '-f', 'docker-compose.ci.yml']
const E2E = ['compose', '-p', 'pingpint-e2e', '-f', 'docker-compose.prod.yml', '-f', 'docker-compose.e2e.yml']
const E2E_OPEN = [...E2E, '-f', 'docker-compose.e2e-open.yml']

const inCi = (...command) => [...CI, 'run', '--rm', '-T', '--no-deps', 'quality', ...command]
const workspace = (name) => inCi('npm', 'run', 'test:coverage', '-w', `@pingpint/${name}`)

const STEPS = {
  setup: ['Setup', [[...CI, 'build'], [...CI, 'run', '--rm', '-T', 'migrate']]],
  checks: [
    ['lint', 'Lint', inCi('npm', 'run', 'lint')],
    ['types', 'Type check', inCi('npm', 'run', 'typecheck')],
    ['shared', 'Shared tests', workspace('shared')],
    ['server', 'Server tests', workspace('server')],
    ['web', 'Web tests', workspace('web')],
    ['runner', 'Runner tests', inCi('npm', 'run', 'test:runner')],
  ],
  e2e: ['E2E', [[...E2E, 'build'], [...E2E, 'run', '--rm', '-T', 'e2e']]],
}

export function parseArgs(argv, env) {
  for (const arg of argv) if (arg !== '--open') throw new Error(`Unknown argument: ${arg}`)
  // `npm test --open` (without "--") reaches us as an npm setting.
  return { open: argv.includes('--open') || env.npm_config_open === 'true' }
}

export function newSuite(id, label, commands = []) {
  return { id, label, commands, status: 'waiting', output: [], passed: 0, failed: 0, total: 0, coverage: null, seconds: 0 }
}

const stripAnsi = (text) => text.replace(/\x1b\[[0-9;]*m/g, '')

/** Picks counts and coverage out of one line of Vitest, node:test or Playwright output. */
export function readLine(suite, raw) {
  const line = stripAnsi(raw).trimEnd()
  if (!line.trim()) return
  suite.output.push(line)
  let m
  if ((m = line.match(/^\s*Tests\s+(?:(\d+) failed\s*\|?\s*)?(?:(\d+) passed)?.*\(\d+\)/))) {
    suite.failed = Number(m[1] ?? 0)
    suite.passed = Number(m[2] ?? 0)
  } else if ((m = line.match(/^All files\s*\|(.+)$/))) {
    suite.coverage = Math.min(...m[1].split('|').map(Number).filter(Number.isFinite).slice(0, 4))
  } else if ((m = line.match(/^(?:#|ℹ) (pass|fail) (\d+)$/))) {
    suite[m[1] === 'pass' ? 'passed' : 'failed'] = Number(m[2])
  } else if ((m = line.match(/^Running (\d+) tests? using/))) {
    suite.total = Number(m[1])
  } else if (suite.total && (m = line.match(/^\s*([✓✘]|ok|x)\s+\d+\s/))) {
    if (m[1] === '✘' || m[1] === 'x') suite.failed++
    else suite.passed++
  }
}

export function summary(suite) {
  const parts = []
  if (suite.total) parts.push(`${suite.passed + suite.failed}/${suite.total} run`)
  else if (suite.passed || suite.failed) parts.push(`${suite.passed} passed`)
  if (suite.failed) parts.push(`${suite.failed} failed`)
  if (suite.coverage !== null) parts.push(`coverage ${suite.coverage}%`)
  return parts.join(', ')
}

export function failureLines(suite, max = 6) {
  const telling = suite.output
    .filter((l) => /error TS\d+|^\s*\d+:\d+\s+(error|warning)|AssertionError|^ERROR:|✘|\bFAIL\b|^\s*Error:|not ok/.test(l))
    .map((l) => l.trim())
  return (telling.length ? [...new Set(telling)] : suite.output.slice(-max)).slice(0, max)
}

// ---------- terminal ----------

const color = (code) => (text) => (process.stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text)
const [bold, dim, red, green, yellow] = [1, 2, 31, 32, 33].map(color)
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
let drawn = 0

function bar(suite) {
  if (!suite.total) return ''
  const done = Math.round(((suite.passed + suite.failed) / suite.total) * 20)
  return `[${'█'.repeat(done)}${'░'.repeat(Math.max(0, 20 - done))}] `
}

function row(suite) {
  const spin = SPINNER[Math.floor(Date.now() / 120) % SPINNER.length]
  const mark = { passed: green('✓ PASS'), failed: red('✗ FAIL'), running: yellow(`${spin} RUN `), waiting: dim('· WAIT') }
  const time = suite.seconds ? dim(` ${suite.seconds.toFixed(1)}s`) : ''
  return `  ${mark[suite.status]}  ${suite.label.padEnd(14)}${bar(suite)}${summary(suite)}${time}`
}

/**
 * Makes the lines safe to redraw in place: none may wrap, and together they must be
 * shorter than the terminal, or the cursor cannot get back to the first one.
 */
export function fit(lines, columns, rows) {
  const room = Math.max(1, rows - 1) // the cursor needs a line below the table
  let out = lines
  if (out.length > room) out = out.filter((line) => line !== '')
  if (out.length > room) out = out.slice(-room)
  return out.map((line) => {
    const text = stripAnsi(line)
    return text.length < columns ? line : `${text.slice(0, columns - 2)}…`
  })
}

function draw(suites, started, last = false) {
  if (!process.stdout.isTTY) return
  const { columns = 80, rows = 24 } = process.stdout
  const title = bold('PingPint checks') + dim(`  ${((Date.now() - started) / 1000).toFixed(0)}s`)
  const lines = fit([title, '', ...suites.map(row), ''], columns, last ? Infinity : rows) // the last frame may scroll: show every step
  // One write per frame: go to the top of the last frame, clear it, print the new one.
  const up = drawn ? `\x1b[${drawn}A\r` : ''
  process.stdout.write(`${up}\x1b[J${lines.join('\n')}\n`)
  drawn = lines.length
}

// ---------- running ----------

function exec(suite, args) {
  const log = join(LOGS, `${suite.id}.log`)
  appendFileSync(log, `$ docker ${args.join(' ')}\n`)
  return new Promise((done) => {
    const child = spawn('docker', args, { cwd: ROOT, env: { ...process.env, ...E2E_ENV }, stdio: ['ignore', 'pipe', 'pipe'] })
    for (const stream of [child.stdout, child.stderr]) {
      createInterface({ input: stream }).on('line', (line) => {
        appendFileSync(log, `${stripAnsi(line)}\n`)
        readLine(suite, line)
      })
    }
    child.on('error', (error) => {
      readLine(suite, error.message)
      done(1)
    })
    child.on('close', done)
  })
}

async function run(suite) {
  const started = Date.now()
  suite.status = 'running'
  writeFileSync(join(LOGS, `${suite.id}.log`), '')
  let code = 0
  for (const args of suite.commands) if ((code = await exec(suite, args)) !== 0) break
  suite.seconds = (Date.now() - started) / 1000
  suite.status = code === 0 ? 'passed' : 'failed'
  if (!process.stdout.isTTY) console.log(row(suite))
}

function report(suites, started) {
  const failed = suites.filter((s) => s.status !== 'passed')
  for (const suite of failed.filter((s) => s.status === 'failed')) {
    console.log(red(bold(`${suite.label} failed`)) + dim(`  output/test-logs/${suite.id}.log`))
    for (const line of failureLines(suite)) console.log(`  ${red('•')} ${line.slice(0, 140)}`)
    console.log()
  }
  const seconds = dim(`in ${((Date.now() - started) / 1000).toFixed(0)}s`)
  console.log(
    failed.length
      ? red(bold(`✗ ${failed.length} of ${suites.length} did not pass`)) + ` ${seconds}`
      : green(bold(`✓ All ${suites.length} passed`)) + ` ${seconds}`,
  )
}

const docker = (args) => spawnSync('docker', args, { cwd: ROOT, env: { ...process.env, ...E2E_ENV }, stdio: 'ignore' })
const cleanCi = () => docker([...CI, 'down', '-v'])
const cleanE2e = () => docker([...E2E_OPEN, 'down', '-v'])

function openBrowser(url) {
  const [command, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
}

/** Starts Playwright's window as a web page and waits until Ctrl+C. */
async function openPlaywright() {
  console.log(`\n${bold('Browser tests')}  building the production images…`)
  const up = spawnSync('docker', [...E2E_OPEN, 'up', '--build', '-d', 'e2e'], { cwd: ROOT, env: { ...process.env, ...E2E_ENV }, stdio: 'inherit' })
  if (up.status !== 0) return 1
  for (let i = 0; i < 60; i++) {
    if (await fetch(UI_URL).then((r) => r.ok, () => false)) {
      console.log(`\n${green('Playwright is ready:')} ${UI_URL}   ${dim('(Ctrl+C to stop and clean up)')}`)
      openBrowser(UI_URL)
      return new Promise(() => setInterval(() => {}, 60_000))
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  console.error(red(`Playwright did not answer at ${UI_URL}.`))
  return 1
}

async function main() {
  const { open } = parseArgs(process.argv.slice(2), process.env)
  if (docker(['info']).status !== 0) {
    console.error('Docker is not running. Start Docker Desktop and try again.')
    return 1
  }
  mkdirSync(LOGS, { recursive: true })
  process.on('SIGINT', () => {
    console.log(dim('\nStopping and cleaning up…'))
    cleanCi()
    cleanE2e()
    process.exit(130)
  })

  const setup = newSuite('setup', ...STEPS.setup)
  const checks = STEPS.checks.map(([id, label, args]) => newSuite(id, label, [args]))
  const e2e = newSuite('e2e', ...STEPS.e2e)
  const suites = open ? [setup, ...checks] : [setup, ...checks, e2e]

  const started = Date.now()
  const timer = setInterval(() => draw(suites, started), 120)
  try {
    await run(setup)
    if (setup.status === 'passed') {
      await Promise.all(checks.map(run))
      cleanCi()
      // After the others, so building the production images does not slow them down.
      if (!open) await run(e2e)
    }
  } finally {
    clearInterval(timer)
    draw(suites, started, true)
    cleanCi()
    if (!open) cleanE2e()
  }
  report(suites, started)
  const code = suites.every((s) => s.status === 'passed') ? 0 : 1
  if (!open || setup.status !== 'passed') return code
  const opened = await openPlaywright()
  cleanE2e()
  return opened || code
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error.message)
      process.exit(1)
    },
  )
}

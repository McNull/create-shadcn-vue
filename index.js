#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  HEADER, USAGE, detectPackageManager, parseArgs,
  patchTsconfig, VITE_CONFIG, addTailwindImport, addCssImport,
  allowBuildScriptsPkg, pnpmWorkspaceYaml,
  featuresToPrompt, buildVueArgs, APP_VUE, doneMessage,
} from './lib.js'

const pm = detectPackageManager(process.env.npm_config_user_agent)
let verbose = false

function run(cmd, args, opts = {}) {
  if (verbose) console.log(`$ ${[cmd, ...args].join(' ')}${opts.cwd ? `  (cwd: ${opts.cwd})` : ''}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts })
  if (r.status !== 0) {
    console.error(`\nCommand failed: ${cmd} ${args.join(' ')}`)
    process.exit(r.status ?? 1)
  }
}

function has(cmd) {
  return spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0
}

// create-vue: `pm create vue [--] <args>`; npm needs `--` before flags.
function createArgs(base, args) {
  return pm.sep && args.length ? [...base, '--', ...args] : [...base, ...args]
}

// Checklist prompt: arrows to move, space to toggle, a to toggle all, enter
// to confirm. Returns the flags for the features the user didn't already pass.
async function promptFeatures(vueArgs) {
  const pending = featuresToPrompt(vueArgs)
  if (!pending.length || !process.stdin.isTTY) return []

  const selected = new Array(pending.length).fill(false)
  let cursor = 0
  const out = process.stdout

  const render = (first) => {
    if (!first) out.write(`\x1b[${pending.length + 1}A`) // move up over prior frame
    out.write('Select features to include (\u2191/\u2193 move, space toggle, a all, enter confirm):\x1b[K\n')
    pending.forEach((f, i) => {
      const box = selected[i] ? '\x1b[32m\u25c9\x1b[0m' : '\u25ef'
      const line = `${i === cursor ? '\x1b[36m>' : ' '} ${box} ${f.label}\x1b[0m`
      out.write(line + '\x1b[K\n')
    })
  }

  process.stdin.setRawMode(true)
  process.stdin.resume()
  render(true)

  return new Promise((resolve) => {
    const onData = (buf) => {
      const key = buf.toString()
      if (key === '\x1b[A') cursor = (cursor - 1 + pending.length) % pending.length
      else if (key === '\x1b[B') cursor = (cursor + 1) % pending.length
      else if (key === ' ') selected[cursor] = !selected[cursor]
      else if (key === 'a') { const all = selected.some((s) => !s); selected.fill(all) }
      else if (key === '\r' || key === '\n') {
        process.stdin.off('data', onData)
        process.stdin.setRawMode(false)
        process.stdin.pause()
        out.write('\n')
        return resolve(pending.filter((_, i) => selected[i]).map((f) => f.flag))
      } else if (key === '\x03') process.exit(130) // ctrl-c
      render(false)
    }
    process.stdin.on('data', onData)
  })
}

async function main() {
  const plan = parseArgs(process.argv.slice(2))
  verbose = plan.verbose

  if (plan.error) {
    console.error(plan.error + '\n')
    console.log(USAGE)
    process.exit(1)
  }
  if (plan.version) {
    const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
    return console.log(version)
  }
  if (plan.help) return console.log(USAGE)
  if (plan.vueHelp) return run(...splitCmd(createArgs([...pm.create, 'vue'], ['--help'])))
  if (plan.shadcnHelp) return run(...splitCmd([...pm.dlx, 'shadcn-vue@latest', 'init', '--help']))

  console.log(HEADER)

  if (!has(pm.name)) {
    console.error(`${pm.name} is not installed. Install it first: https://pnpm.io/installation`)
    process.exit(1)
  }

  // Fall back to <name>-project if the target directory already exists.
  let name = plan.projectName
  if (existsSync(join(plan.cwd, name))) {
    name = `${plan.projectName}-project`
    console.log(`"${plan.projectName}" already exists, using "${name}" instead.`)
  }
  const dir = join(plan.cwd, name)
  mkdirSync(plan.cwd, { recursive: true })

  // 1. Create vue project. Run from --cwd and pass the bare name so create-vue
  // derives a clean package name (a nested path becomes an escaped mess).
  // Drive the wizard ourselves for features the user didn't pass, then hand
  // create-vue a full flag set (non-interactive) with --bare (no demo app).
  const chosen = await promptFeatures(plan.vueArgs)
  const vueArgs = buildVueArgs(plan.vueArgs, chosen)
  run(...splitCmd(createArgs([...pm.create, 'vue', name], vueArgs)), { cwd: plan.cwd })

  // Allow dependency build scripts (pnpm/bun block them by default, which
  // breaks the installs below). Must happen before any install runs.
  if (pm.name === 'pnpm') {
    const yamlPath = join(dir, 'pnpm-workspace.yaml')
    writeFileSync(yamlPath, pnpmWorkspaceYaml(existsSync(yamlPath) ? readFileSync(yamlPath, 'utf8') : ''))
  } else {
    const pkgPath = join(dir, 'package.json')
    const patched = allowBuildScriptsPkg(readFileSync(pkgPath, 'utf8'), pm.name)
    if (patched) writeFileSync(pkgPath, patched)
  }

  // 2. Tailwind. Write the stylesheet at src/assets/main.css and make sure
  // main.ts imports it (create-vue's --bare ships neither).
  run(pm.add[0], [...pm.add.slice(1), 'tailwindcss', '@tailwindcss/vite'], { cwd: dir })
  const cssFile = join(dir, 'src', 'assets', 'main.css')
  mkdirSync(join(dir, 'src', 'assets'), { recursive: true })
  writeFileSync(cssFile, addTailwindImport(existsSync(cssFile) ? readFileSync(cssFile, 'utf8') : ''))
  const mainTs = join(dir, 'src', 'main.ts')
  if (existsSync(mainTs)) writeFileSync(mainTs, addCssImport(readFileSync(mainTs, 'utf8')))

  // 3. tsconfig
  for (const f of ['tsconfig.json', 'tsconfig.app.json']) {
    const p = join(dir, f)
    if (existsSync(p)) writeFileSync(p, patchTsconfig(readFileSync(p, 'utf8')))
  }

  // 4. vite config
  writeFileSync(join(dir, 'vite.config.ts'), VITE_CONFIG)

  // 5. shadcn-vue init
  run(...splitCmd([...pm.dlx, 'shadcn-vue@latest', 'init', ...plan.shadcnArgs]), { cwd: dir })

  // 6. Unless --bare, add the demo button component + App.vue.
  if (!plan.bare) {
    run(...splitCmd([...pm.dlx, 'shadcn-vue@latest', 'add', 'button']), { cwd: dir })
    writeFileSync(join(dir, 'src', 'App.vue'), APP_VUE)
  }

  console.log(doneMessage(dir, pm.dlx, pm.name))
}

function splitCmd(parts) {
  return [parts[0], parts.slice(1)]
}

main()

#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  USAGE, detectPackageManager, parseArgs,
  patchTsconfig, VITE_CONFIG, addTailwindImport,
} from './lib.js'

const pm = detectPackageManager(process.env.npm_config_user_agent)

function run(cmd, args, opts = {}) {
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

function main() {
  const plan = parseArgs(process.argv.slice(2))

  if (plan.error) {
    console.error(plan.error + '\n')
    console.log(USAGE)
    process.exit(1)
  }
  if (plan.help) return console.log(USAGE)
  if (plan.vueHelp) return run(...splitCmd(createArgs([...pm.create, 'vue'], ['--help'])))
  if (plan.shadcnHelp) return run(...splitCmd([...pm.dlx, 'shadcn-vue@latest', 'init', '--help']))

  if (!has(pm.name)) {
    console.error(`${pm.name} is not installed. Install it first: https://pnpm.io/installation`)
    process.exit(1)
  }

  // Fall back to <name>-project if the target directory already exists.
  let dir = plan.projectName
  if (existsSync(dir)) {
    dir = `${plan.projectName}-project`
    console.log(`"${plan.projectName}" already exists, using "${dir}" instead.`)
  }

  // 1. Create vue project (typescript is required for the tsconfig/alias setup).
  const vueArgs = plan.vueArgs.includes('--ts') || plan.vueArgs.includes('--typescript') || plan.vueArgs.includes('--default')
    ? plan.vueArgs
    : ['--ts', ...plan.vueArgs]
  run(...splitCmd(createArgs([...pm.create, 'vue', dir], vueArgs)))

  // 2. Tailwind
  run(pm.add[0], [...pm.add.slice(1), 'tailwindcss', '@tailwindcss/vite'], { cwd: dir })
  const cssPath = join(dir, 'src', 'assets', 'main.css')
  const cssFile = existsSync(cssPath) ? cssPath : join(dir, 'src', 'style.css')
  writeFileSync(cssFile, addTailwindImport(existsSync(cssFile) ? readFileSync(cssFile, 'utf8') : ''))

  // 3. tsconfig
  for (const f of ['tsconfig.json', 'tsconfig.app.json']) {
    const p = join(dir, f)
    if (existsSync(p)) writeFileSync(p, patchTsconfig(readFileSync(p, 'utf8')))
  }

  // 4. vite config
  writeFileSync(join(dir, 'vite.config.ts'), VITE_CONFIG)

  // 5. shadcn-vue init
  run(...splitCmd([...pm.dlx, 'shadcn-vue@latest', 'init', ...plan.shadcnArgs]), { cwd: dir })

  console.log(`\nDone. cd ${dir} && ${pm.name} run dev`)
}

function splitCmd(parts) {
  return [parts[0], parts.slice(1)]
}

main()

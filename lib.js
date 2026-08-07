// Pure, testable helpers for create-shadcn-vue.

export const HEADER = String.raw`
▄█████ ▄▄ ▄▄  ▄▄▄  ▄▄▄▄   ▄▄▄▄ ▄▄  ▄▄     ██  ██ ▄▄ ▄▄ ▄▄▄▄▄ 
▀▀▀▄▄▄ ██▄██ ██▀██ ██▀██ ██▀▀▀ ███▄██ ▄▄▄ ██▄▄██ ██ ██ ██▄▄  
█████▀ ██ ██ ██▀██ ████▀ ▀████ ██ ▀██      ▀██▀  ▀███▀ ██▄▄▄
`

export const USAGE = `pnpm create shadcn-vue@latest [options] <project-name>

Options:
  --help, -h        Show this help message and exit
  --version         Print the version number and exit
  --default         Combine all defaults for vue, tailwindcss, shadcn-vue and vitest.
  --cwd <dir>       Directory to create the project in (default: current dir).
  --verbose         Print each command before running it.
  --bare            Skip installing the demo button component and App.vue.

vue options:
  --vue-*           Passed to \`create-vue\` (e.g. --vue-router -> --router,
                    --vue-eslint -> --eslint). Use --vue-foo=bar for values.
  --vue-help        Show create-vue's available options.

shadcn-vue options:
  --shadcn-*        Passed to \`shadcn-vue init\` (e.g. --shadcn-base-color=zinc).
  --shadcn-help     Show shadcn-vue init's available options.
`

// Map an npm_config_user_agent string to the package manager commands we need.
export function detectPackageManager(userAgent = '') {
  const name = userAgent.split('/')[0] || 'pnpm'
  const table = {
    pnpm: { create: ['pnpm', 'create'], dlx: ['pnpm', 'dlx'], add: ['pnpm', 'add'], sep: false },
    npm: { create: ['npm', 'create'], dlx: ['npx'], add: ['npm', 'install'], sep: true },
    yarn: { create: ['yarn', 'create'], dlx: ['yarn', 'dlx'], add: ['yarn', 'add'], sep: false },
    bun: { create: ['bun', 'create'], dlx: ['bunx', '--bun'], add: ['bun', 'add'], sep: false },
  }
  return { name, ...(table[name] || table.pnpm) }
}

// Parse CLI argv (without node/script). Returns a structured plan.
export function parseArgs(argv) {
  const out = {
    help: false,
    version: false,
    vueHelp: false,
    shadcnHelp: false,
    defaults: false,
    verbose: false,
    bare: false,
    cwd: '.',
    projectName: undefined,
    vueArgs: [],
    shadcnArgs: [],
    error: undefined,
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--cwd') out.cwd = argv[++i] ?? '.'
    else if (arg.startsWith('--cwd=')) out.cwd = arg.slice('--cwd='.length)
    else if (arg === '--help' || arg === '-h') out.help = true
    else if (arg === '--version') out.version = true
    else if (arg === '--vue-help') out.vueHelp = true
    else if (arg === '--shadcn-help') out.shadcnHelp = true
    else if (arg === '--default') out.defaults = true
    else if (arg === '--verbose') out.verbose = true
    else if (arg === '--bare') out.bare = true
    else if (arg.startsWith('--vue-')) out.vueArgs.push('--' + arg.slice('--vue-'.length))
    else if (arg.startsWith('--shadcn-')) out.shadcnArgs.push('--' + arg.slice('--shadcn-'.length))
    else if (arg.startsWith('-')) out.error = `Unknown option: ${arg}`
    else if (out.projectName === undefined) out.projectName = arg
    else out.error = `Unexpected argument: ${arg}`
  }

  if (out.defaults) {
    out.vueArgs.unshift('--default', '--vitest')
    out.shadcnArgs.unshift('--defaults')
  }

  const wantsHelp = out.help || out.version || out.vueHelp || out.shadcnHelp
  if (!wantsHelp && !out.projectName && !out.error) out.error = 'Missing <project-name>.'
  return out
}

// Strip // and /* */ comments and trailing commas so JSON.parse accepts
// tsconfig jsonc. Scans char-by-char so it never touches // or /**/ that
// live inside strings (e.g. the "src/**/*" glob).
export function stripJsonc(src) {
  let out = ''
  let inStr = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    const next = src[i + 1]
    if (inStr) {
      out += c
      if (c === '\\') { out += next; i++ }
      else if (c === '"') inStr = false
    } else if (c === '"') {
      inStr = true
      out += c
    } else if (c === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++
      out += '\n'
    } else if (c === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++
      i++ // skip closing /
    } else {
      out += c
    }
  }
  return out.replace(/,(\s*[}\]])/g, '$1')
}

// Add shadcn's baseUrl + @/* path alias to a tsconfig(.app).json, preserving other keys.
export function patchTsconfig(content) {
  const obj = JSON.parse(stripJsonc(content))
  obj.compilerOptions = {
    ...obj.compilerOptions,
    baseUrl: '.',
    ignoreDeprecations: '6.0',
    paths: { ...(obj.compilerOptions?.paths ?? {}), '@/*': ['./src/*'] },
  }
  return JSON.stringify(obj, null, 2) + '\n'
}

export const VITE_CONFIG = `import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
})
`

// The yes/no features create-vue's wizard asks about, in its order.
// TypeScript is omitted: shadcn's @/* alias requires it, so it's always on.
export const VUE_FEATURES = [
  { flag: '--jsx', label: 'JSX Support' },
  { flag: '--router', label: 'Router (SPA development)' },
  { flag: '--pinia', label: 'Pinia (state management)' },
  { flag: '--vitest', label: 'Vitest (unit testing)' },
  { flag: '--playwright', label: 'Playwright (end-to-end testing)' },
  { flag: '--eslint', label: 'ESLint (error prevention)' },
  { flag: '--prettier', label: 'Prettier (code formatting)' },
]

// ponytail: mirrors create-vue's prompt list; re-sync if its flags change.
// Features the user didn't already pass on the CLI, i.e. worth prompting for.
export function featuresToPrompt(vueArgs, features = VUE_FEATURES) {
  const alias = { '--ts': '--typescript', '--router': '--vue-router' }
  const given = new Set(vueArgs)
  return features.filter((f) => !given.has(f.flag) && !given.has(alias[f.flag]))
}

// Merge CLI flags with the wizard's chosen flags; always force TypeScript
// (shadcn's @/* alias needs it) and --bare (no demo app).
export function buildVueArgs(provided, chosen) {
  const args = [...new Set([...provided, ...chosen])]
  if (!args.includes('--ts') && !args.includes('--typescript')) args.unshift('--ts')
  if (!args.includes('--bare')) args.push('--bare')
  return args
}

export const TAILWIND_IMPORT = '@import "tailwindcss";\n'

// Prepend the tailwind import if it's not already present.
export function addTailwindImport(css = '') {
  return css.includes('@import "tailwindcss"') ? css : TAILWIND_IMPORT + '\n' + css
}

// Demo App.vue wired to the shadcn button (written unless --bare).
export const APP_VUE = `<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@/components/ui/button'

const count = ref(0)
</script>

<template>
  <main class="flex min-h-svh flex-col items-center justify-center gap-6">
    <h1 class="text-3xl font-bold tracking-tight">Welcome</h1>
    <p class="text-muted-foreground">You did it!</p>
    <Button @click="count++">Clicked {{ count }} times</Button>
  </main>
</template>
`

// Final "what next" message. \`dlx\` is the pm's dlx command array, \`pm\` its
// name (for the run script).
export function doneMessage(dir, dlx, pm) {
  const d = dlx.join(' ')
  return [
    '',
    'Done!',
    '',
    `cd ${dir}`,
    `${pm} run dev`,
    '',
    '# Add shadcn-vue components:',
    `${d} shadcn-vue@latest add <component>`,
    '',
    '# Add agent skills:',
    `${d} skills add unovue/shadcn-vue`,
    '',
  ].join('\n')
}

export const CSS_IMPORT = "import './assets/main.css'"

// Ensure main.ts imports the stylesheet (create-vue's --bare omits it).
export function addCssImport(mainTs = '') {
  return mainTs.includes('./assets/main.css') ? mainTs : CSS_IMPORT + '\n\n' + mainTs
}

// pnpm and bun block dependency build scripts by default; without an allowlist
// esbuild/vue-demi/etc. never build and installs (incl. shadcn's own) fail.
// ponytail: static list, extend if a new dep's postinstall gets blocked.
export const BUILD_ALLOWLIST = ['esbuild', 'vue-demi', '@parcel/watcher', '@tailwindcss/oxide']

// bun's allowlist lives in package.json; return patched JSON or null if N/A.
export function allowBuildScriptsPkg(pkgJson, pmName, deps = BUILD_ALLOWLIST) {
  if (pmName !== 'bun') return null // npm/yarn build by default; pnpm uses yaml
  const obj = typeof pkgJson === 'string' ? JSON.parse(pkgJson) : pkgJson
  obj.trustedDependencies = [...new Set([...(obj.trustedDependencies ?? []), ...deps])]
  return JSON.stringify(obj, null, 2) + '\n'
}

// pnpm reads its build-script allowlist from pnpm-workspace.yaml (not
// package.json). pnpm 10 uses the `onlyBuiltDependencies` list; pnpm 11 uses
// the `allowBuilds` map. Write both so either version picks up its own key.
// Append to existing content and stay idempotent.
export function pnpmWorkspaceYaml(existing = '', deps = BUILD_ALLOWLIST) {
  if (existing.includes('allowBuilds')) return existing
  const list = 'onlyBuiltDependencies:\n' + deps.map((d) => `  - "${d}"`).join('\n') + '\n'
  const map = 'allowBuilds:\n' + deps.map((d) => `  "${d}": true`).join('\n') + '\n'
  return existing.trim() ? existing.replace(/\n*$/, '\n') + list + map : list + map
}

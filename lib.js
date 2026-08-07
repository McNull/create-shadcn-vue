// Pure, testable helpers for create-shadcn-vue.

export const USAGE = `pnpm create shadcn-vue@latest [options] <project-name>

Options:
  --help, -h        Show this help message and exit
  --default         Combine all defaults for vue, tailwindcss, shadcn-vue and vitest.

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
    npm: { create: ['npm', 'create'], dlx: ['npm', 'exec', '--'], add: ['npm', 'install'], sep: true },
    yarn: { create: ['yarn', 'create'], dlx: ['yarn', 'dlx'], add: ['yarn', 'add'], sep: false },
    bun: { create: ['bun', 'create'], dlx: ['bunx'], add: ['bun', 'add'], sep: false },
  }
  return { name, ...(table[name] || table.pnpm) }
}

// Parse CLI argv (without node/script). Returns a structured plan.
export function parseArgs(argv) {
  const out = {
    help: false,
    vueHelp: false,
    shadcnHelp: false,
    defaults: false,
    projectName: undefined,
    vueArgs: [],
    shadcnArgs: [],
    error: undefined,
  }

  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') out.help = true
    else if (arg === '--vue-help') out.vueHelp = true
    else if (arg === '--shadcn-help') out.shadcnHelp = true
    else if (arg === '--default') out.defaults = true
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

  const wantsHelp = out.help || out.vueHelp || out.shadcnHelp
  if (!wantsHelp && !out.projectName && !out.error) out.error = 'Missing <project-name>.'
  return out
}

// Strip // and /* */ comments and trailing commas so JSON.parse accepts tsconfig jsonc.
export function stripJsonc(src) {
  const noComments = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
  return noComments.replace(/,(\s*[}\]])/g, '$1')
}

// Add shadcn's baseUrl + @/* path alias to a tsconfig(.app).json, preserving other keys.
export function patchTsconfig(content) {
  const obj = JSON.parse(stripJsonc(content))
  obj.compilerOptions = {
    ...obj.compilerOptions,
    baseUrl: '.',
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
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
`

export const TAILWIND_IMPORT = '@import "tailwindcss";\n'

// Prepend the tailwind import if it's not already present.
export function addTailwindImport(css = '') {
  return css.includes('@import "tailwindcss"') ? css : TAILWIND_IMPORT + '\n' + css
}

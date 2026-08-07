import { describe, it, expect } from 'vitest'
import {
  parseArgs, detectPackageManager, patchTsconfig,
  stripJsonc, addTailwindImport, TAILWIND_IMPORT, addCssImport,
  allowBuildScriptsPkg, pnpmWorkspaceYaml,
  featuresToPrompt, buildVueArgs, doneMessage,
} from './lib.js'

describe('parseArgs', () => {
  it('requires a project name', () => {
    expect(parseArgs([]).error).toMatch(/Missing/)
  })
  it('takes the project name and routes prefixed flags', () => {
    const p = parseArgs(['--vue-router', '--shadcn-base-color=zinc', 'my-app'])
    expect(p.projectName).toBe('my-app')
    expect(p.vueArgs).toEqual(['--router'])
    expect(p.shadcnArgs).toEqual(['--base-color=zinc'])
    expect(p.error).toBeUndefined()
  })
  it('--default expands defaults for both tools', () => {
    const p = parseArgs(['--default', 'app'])
    expect(p.vueArgs).toContain('--vitest')
    expect(p.shadcnArgs).toContain('--defaults')
  })
  it('--version skips the project-name requirement', () => {
    const p = parseArgs(['--version'])
    expect(p.version).toBe(true)
    expect(p.error).toBeUndefined()
  })
  it('help variants skip the project-name requirement', () => {
    expect(parseArgs(['--help']).help).toBe(true)
    expect(parseArgs(['--vue-help']).error).toBeUndefined()
    expect(parseArgs(['--shadcn-help']).shadcnHelp).toBe(true)
  })
  it('--cwd sets the working directory', () => {
    expect(parseArgs(['--cwd', './tmp/test', 'app']).cwd).toBe('./tmp/test')
    expect(parseArgs(['--cwd=./tmp/test', 'app']).cwd).toBe('./tmp/test')
    expect(parseArgs(['app']).cwd).toBe('.')
  })
  it('--verbose flag', () => {
    expect(parseArgs(['--verbose', 'app']).verbose).toBe(true)
    expect(parseArgs(['app']).verbose).toBe(false)
  })
  it('--bare flag', () => {
    expect(parseArgs(['--bare', 'app']).bare).toBe(true)
    expect(parseArgs(['app']).bare).toBe(false)
  })
  it('rejects unknown options', () => {
    expect(parseArgs(['--bogus', 'a']).error).toMatch(/Unknown/)
  })
})

describe('detectPackageManager', () => {
  it('detects from user agent, defaults to pnpm', () => {
    expect(detectPackageManager('npm/10.0.0 node/v20').name).toBe('npm')
    expect(detectPackageManager('npm/1').dlx).toEqual(['npx'])
    expect(detectPackageManager('bun/1.0.0').dlx).toEqual(['bunx', '--bun'])
    expect(detectPackageManager('').name).toBe('pnpm')
    expect(detectPackageManager('npm/1').sep).toBe(true)
  })
})

describe('doneMessage', () => {
  it('uses the pm dlx and run syntax', () => {
    const msg = doneMessage('my-app', ['bunx', '--bun'], 'bun')
    expect(msg).toContain('cd my-app')
    expect(msg).toContain('bun run dev')
    expect(msg).toContain('bunx --bun shadcn-vue@latest add <component>')
    expect(msg).toContain('bunx --bun skills add unovue/shadcn-vue')
  })
  it('npm uses npx for dlx and npm for run', () => {
    const msg = doneMessage('a', ['npx'], 'npm')
    expect(msg).toContain('npm run dev')
    expect(msg).toContain('npx shadcn-vue@latest add <component>')
  })
})

describe('tsconfig patching', () => {
  it('adds baseUrl and @/* alias while keeping existing keys', () => {
    const out = patchTsconfig('{\n  // c\n  "files": [],\n  "compilerOptions": { "strict": true },\n}')
    const obj = JSON.parse(out)
    expect(obj.files).toEqual([])
    expect(obj.compilerOptions.strict).toBe(true)
    expect(obj.compilerOptions.baseUrl).toBe('.')
    expect(obj.compilerOptions.ignoreDeprecations).toBe('6.0')
    expect(obj.compilerOptions.paths['@/*']).toEqual(['./src/*'])
  })
  it('strips comments and trailing commas', () => {
    expect(JSON.parse(stripJsonc('{"a":1,/*x*/ "b":2,}'))).toEqual({ a: 1, b: 2 })
  })
  it('keeps https:// inside strings', () => {
    expect(JSON.parse(stripJsonc('{"u":"https://x.com"}')).u).toBe('https://x.com')
  })
  it('keeps /**/ glob patterns inside strings', () => {
    const out = patchTsconfig('{\n  // c\n  "include": ["env.d.ts", "src/**/*", "src/**/*.vue"],\n  "exclude": ["src/**/__tests__/*"],\n  "compilerOptions": { "noUncheckedIndexedAccess": true }\n}')
    const obj = JSON.parse(out)
    expect(obj.include).toEqual(['env.d.ts', 'src/**/*', 'src/**/*.vue'])
    expect(obj.exclude).toEqual(['src/**/__tests__/*'])
    expect(obj.compilerOptions.baseUrl).toBe('.')
  })
})

describe('allowBuildScriptsPkg', () => {
  it('adds trustedDependencies for bun and dedupes', () => {
    const out = JSON.parse(allowBuildScriptsPkg('{"trustedDependencies":["esbuild"]}', 'bun', ['esbuild', 'vue-demi']))
    expect(out.trustedDependencies).toEqual(['esbuild', 'vue-demi'])
  })
  it('returns null for npm and pnpm', () => {
    expect(allowBuildScriptsPkg('{}', 'npm')).toBeNull()
    expect(allowBuildScriptsPkg('{}', 'pnpm')).toBeNull()
  })
})

describe('pnpmWorkspaceYaml', () => {
  it('writes both the list and map allowlist keys, quoted', () => {
    const out = pnpmWorkspaceYaml('', ['@parcel/watcher'])
    expect(out).toContain('onlyBuiltDependencies:\n  - "@parcel/watcher"')
    expect(out).toContain('allowBuilds:\n  "@parcel/watcher": true')
  })
  it('appends to existing content and is idempotent', () => {
    const once = pnpmWorkspaceYaml('packages:\n  - a', ['esbuild'])
    expect(once).toContain('packages:')
    expect(once).toContain('allowBuilds:')
    expect(pnpmWorkspaceYaml(once, ['esbuild'])).toBe(once)
  })
})

describe('featuresToPrompt', () => {
  it('never prompts for TypeScript (always on)', () => {
    expect(featuresToPrompt([]).map((f) => f.flag)).not.toContain('--ts')
  })
  it('skips features already provided, incl. aliases', () => {
    const pending = featuresToPrompt(['--router'])
    const flags = pending.map((f) => f.flag)
    expect(flags).not.toContain('--router')
    expect(flags).toContain('--pinia')
  })
  it('prompts for all when nothing provided', () => {
    expect(featuresToPrompt([]).length).toBeGreaterThan(0)
  })
})

describe('buildVueArgs', () => {
  it('merges, dedupes, forces --ts and --bare', () => {
    expect(buildVueArgs([], ['--router'])).toEqual(['--ts', '--router', '--bare'])
  })
  it('does not double --ts or --bare', () => {
    const out = buildVueArgs(['--typescript', '--bare'], [])
    expect(out.filter((a) => a === '--ts')).toHaveLength(0)
    expect(out.filter((a) => a === '--bare')).toHaveLength(1)
  })
})

describe('addTailwindImport', () => {
  it('prepends the import', () => {
    expect(addTailwindImport('body{}')).toBe(TAILWIND_IMPORT + '\nbody{}')
  })
  it('is idempotent', () => {
    const once = addTailwindImport('x')
    expect(addTailwindImport(once)).toBe(once)
  })
})

describe('addCssImport', () => {
  it('prepends the css import', () => {
    const out = addCssImport("import { createApp } from 'vue'\n")
    expect(out.startsWith("import './assets/main.css'")).toBe(true)
    expect(out).toContain('createApp')
  })
  it('is idempotent', () => {
    const once = addCssImport('x')
    expect(addCssImport(once)).toBe(once)
  })
})

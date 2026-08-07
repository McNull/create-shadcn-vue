import { describe, it, expect } from 'vitest'
import {
  parseArgs, detectPackageManager, patchTsconfig,
  stripJsonc, addTailwindImport, TAILWIND_IMPORT,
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
  it('help variants skip the project-name requirement', () => {
    expect(parseArgs(['--help']).help).toBe(true)
    expect(parseArgs(['--vue-help']).error).toBeUndefined()
    expect(parseArgs(['--shadcn-help']).shadcnHelp).toBe(true)
  })
  it('rejects unknown options', () => {
    expect(parseArgs(['--bogus', 'a']).error).toMatch(/Unknown/)
  })
})

describe('detectPackageManager', () => {
  it('detects from user agent, defaults to pnpm', () => {
    expect(detectPackageManager('npm/10.0.0 node/v20').name).toBe('npm')
    expect(detectPackageManager('bun/1.0.0').dlx).toEqual(['bunx'])
    expect(detectPackageManager('').name).toBe('pnpm')
    expect(detectPackageManager('npm/1').sep).toBe(true)
  })
})

describe('tsconfig patching', () => {
  it('adds baseUrl and @/* alias while keeping existing keys', () => {
    const out = patchTsconfig('{\n  // c\n  "files": [],\n  "compilerOptions": { "strict": true },\n}')
    const obj = JSON.parse(out)
    expect(obj.files).toEqual([])
    expect(obj.compilerOptions.strict).toBe(true)
    expect(obj.compilerOptions.baseUrl).toBe('.')
    expect(obj.compilerOptions.paths['@/*']).toEqual(['./src/*'])
  })
  it('strips comments and trailing commas', () => {
    expect(JSON.parse(stripJsonc('{"a":1,/*x*/ "b":2,}'))).toEqual({ a: 1, b: 2 })
  })
  it('keeps https:// inside strings', () => {
    expect(JSON.parse(stripJsonc('{"u":"https://x.com"}')).u).toBe('https://x.com')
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

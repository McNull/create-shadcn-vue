import { defineConfig } from 'vitest/config'
import { rmSync, mkdirSync } from 'node:fs'

// Wipe the scratch dir before every run.
rmSync('./tmp/test', { recursive: true, force: true })
mkdirSync('./tmp/test', { recursive: true })

export default defineConfig({
  test: { include: ['*.test.js'] },
})

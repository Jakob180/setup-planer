import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

test('die Logik kennt weder React noch Oberfläche noch Speicher', () => {
  const ordner = join(import.meta.dirname, '../src/logik')
  const dateien = readdirSync(ordner, { recursive: true, encoding: 'utf8' }).filter((d) => /\.tsx?$/.test(d))
  expect(dateien.length).toBeGreaterThan(0)
  for (const datei of dateien) {
    const text = readFileSync(join(ordner, datei), 'utf8')
    expect(datei).not.toMatch(/\.tsx$/)
    expect(text, datei).not.toMatch(/from '(react|react-dom)|from '.*\/(ui|speicher)\//)
  }
})

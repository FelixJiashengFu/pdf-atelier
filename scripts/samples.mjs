// Renders the sample documents in test/fixtures to samples/, sharing one Chrome engine across parallel tabs.
import fs from 'node:fs'
import path from 'node:path'
import { composeBatch, formatReport } from '../lib/compose.js'

const root = path.resolve(import.meta.dirname, '..')
const only = process.argv.slice(2)
const fixtures = path.join(root, 'test', 'fixtures')
const jobs = []
const names = []
for (const file of fs.readdirSync(fixtures).filter(f => f.endsWith('.json')).sort()) {
  const name = path.basename(file, '.json')
  if (only.length > 0 && !only.includes(name)) continue
  const args = JSON.parse(fs.readFileSync(path.join(fixtures, file), 'utf8'))
  if (args.body_path) args.body_path = path.join('test', 'fixtures', args.body_path)
  jobs.push({ path: `samples/${name}.pdf`, ...args })
  names.push(name)
}
const started = Date.now()
const reports = await composeBatch(jobs, { root })
reports.forEach((report, i) => {
  console.log(formatReport(report))
  console.log(`${names[i]} done\n`)
})
console.log(`Total (${reports.length} PDFs): ${((Date.now() - started) / 1000).toFixed(2)} s`)

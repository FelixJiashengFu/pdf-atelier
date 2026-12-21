// Validate both the requested path and its existing ancestors. In particular,
// keep HTML previews and sidecars under the same rules as the finished PDF.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export function resolveOutput(root, requested, extension = '.pdf') {
  const base = fs.realpathSync(root)
  let target = path.resolve(base, requested)
  if (!path.extname(target)) target += extension
  if (path.extname(target).toLowerCase() !== extension) {
    throw new Error('"path" must end in ' + extension + ', got "' + requested + '"')
  }
  const inside = p => {
    const rel = path.relative(base, p)
    if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) {
      throw new Error('"path" must stay inside the workspace (' + base + ')')
    }
  }
  inside(target)
  let probe = path.dirname(target)
  while (!fs.lstatSync(probe, { throwIfNoEntry: false })) probe = path.dirname(probe)
  const parent = fs.realpathSync(probe)
  inside(parent)
  if (!fs.statSync(parent).isDirectory()) throw new Error('output parent is not a directory: ' + probe)
  const existing = fs.lstatSync(target, { throwIfNoEntry: false })
  if (existing && !existing.isFile()) throw new Error('refusing non-file or symlink output: ' + target)
  return path.join(parent, path.relative(probe, target))
}

// Stage all bytes first. Commit the primary PDF last so a failed preview write
// cannot replace an existing PDF. Each rename stays on the destination volume.
export function writeOutputs(files) {
  const staged = []
  try {
    for (const [target, data] of files) {
      const dir = path.dirname(target)
      fs.mkdirSync(dir, { recursive: true })
      const tmp = path.join(dir, '.atelier-' + randomUUID() + '.tmp')
      const fd = fs.openSync(tmp, 'wx')
      staged.push([tmp, target])
      try {
        fs.writeFileSync(fd, data)
      } finally {
        fs.closeSync(fd)
      }
    }
    for (const [tmp, target] of staged) fs.renameSync(tmp, target)
  } finally {
    for (const [tmp] of staged) fs.rmSync(tmp, { force: true })
  }
}

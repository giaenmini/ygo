import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { execSync } from 'node:child_process'

const root = process.cwd()
const web = join(root, 'apps', 'web')
if (!existsSync(join(web, 'src'))) {
  console.error('Hãy chạy tại thư mục gốc card-game')
  process.exit(1)
}

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
    : []
const rel = (p) => relative(root, p).replaceAll('\\', '/')
const git = (cmd) => execSync(`git ${cmd}`, { cwd: root, encoding: 'utf8' })

const sources = walk(join(web, 'src')).filter((p) => /\.(ts|tsx|css)$/.test(p))
const parts = [
  '=== git status ===', git('status --short'),
  '=== git log ===', git('log --oneline -5'),
  ...sources.flatMap((p) => [`=== ${rel(p)} ===`, readFileSync(p, 'utf8')]),
]

const out = resolve(root, '..', 'ygo-arena.txt')
writeFileSync(out, parts.join('\n'), 'utf8')
console.log(`Đã gom ${sources.length} file vào ${out}`)

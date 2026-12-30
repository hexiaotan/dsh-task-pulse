/**
 * Release guard: build, ask npm exactly which files would ship, and reject
 * missing entry points, stray sources, oversized bundles or market metadata
 * that does not match the package version.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const problems = []

const required = [
  'package.json',
  'lib/index.js',
  'lib/client.js',
  'icon.svg',
  'cordis.patch.yml',
  'README.md',
  'README.en.md',
  'LICENSE',
  'market/listing.json',
  'market/description.md',
  'screenshots.json',
  'docs/preview.png',
  'docs/demo.html',
  'docs/market-submission.md',
]
const forbidden = ['src/', 'tests/', 'scripts/', 'node_modules/']

for (const rel of required) {
  if (!existsSync(resolve(root, rel))) problems.push(`missing release file: ${rel}`)
}

const clientPath = resolve(root, 'lib/client.js')
if (existsSync(clientPath)) {
  const bytes = statSync(clientPath).size
  if (bytes > 200 * 1024) problems.push(`lib/client.js is ${bytes} B, budget is 200 KiB`)
  const code = readFileSync(clientPath, 'utf8')
  if (!code.startsWith('/* dsh-taskpulse client bundle')) problems.push('client bundle lost its generated-file banner')
  if (!code.includes('window.__ModuleLoader__.load(')) problems.push('client bundle lacks the host module-loader envelope')
  if (!code.includes(`id: ${JSON.stringify(pkg.name)}`)) problems.push('client bundle id does not match package name')
}

for (const [subpath, target] of [['.', './lib/index.js'], ['./client', './lib/client.js']]) {
  if (pkg.exports?.[subpath] !== target || !existsSync(resolve(root, target))) {
    problems.push(`package exports entry is not packable: ${subpath} -> ${target}`)
  }
}
if (pkg.dsh?.manifestVersion !== 1) problems.push('dsh.manifestVersion must be 1')
if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') problems.push('dsh.bundle.patch must point at ./cordis.patch.yml')
if (!pkg.dsh?.client?.platform || pkg.name !== 'dsh-taskpulse') problems.push('dsh.client metadata is incomplete')

if (existsSync(resolve(root, 'market/listing.json'))) {
  const listing = JSON.parse(readFileSync(resolve(root, 'market/listing.json'), 'utf8'))
  if (listing.name !== pkg.name) problems.push('listing name does not match package name')
  if (!listing.title?.zh || !listing.title?.en) problems.push('listing needs zh and en titles')
  if (!listing.description?.zh || !listing.description?.en) problems.push('listing needs zh and en descriptions')
  if (!listing.repository?.url) problems.push('listing needs repository.url')
  if (!/^data:image\/svg\+xml;base64,/.test(listing.icon ?? '')) problems.push('listing icon must be an inline SVG data URI')
  const version = listing.versions?.find((entry) => entry.version === pkg.version)
  if (!version) problems.push(`listing has no entry for version ${pkg.version}`)
  else if (version.source?.url !== pkg.repository.url) problems.push('listing source URL differs from package repository.url')
  if (!listing.metadata?.category) problems.push('listing metadata.category is required')
}

if (existsSync(resolve(root, 'screenshots.json'))) {
  const shots = JSON.parse(readFileSync(resolve(root, 'screenshots.json'), 'utf8'))
  if (!Array.isArray(shots) || shots.length < 1 || shots.length > 8) problems.push('screenshots.json must list 1-8 screenshots')
  else for (const shot of shots) if (typeof shot !== 'string' || !existsSync(resolve(root, shot))) problems.push(`screenshot is missing: ${shot}`)
}

if (existsSync(resolve(root, 'README.md'))) {
  const readme = readFileSync(resolve(root, 'README.md'), 'utf8')
  if (!readme.includes(pkg.name)) problems.push('README does not mention the package name')
}

const npm = process.env.npm_execpath
const command = npm ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm'
const args = npm ? [npm, 'pack', '--dry-run', '--json', '--ignore-scripts'] : ['pack', '--dry-run', '--json', '--ignore-scripts']
const packed = spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: !npm && process.platform === 'win32' })
if (packed.status !== 0) {
  problems.push(`npm pack --dry-run failed: ${(packed.stderr || packed.stdout || '').trim()}`)
} else {
  let report
  try {
    report = JSON.parse(packed.stdout)[0]
  } catch {
    problems.push('npm pack --dry-run returned unreadable JSON')
  }
  if (report) {
    const files = report.files.map((file) => file.path)
    for (const rel of required) {
      if (!files.includes(rel)) problems.push(`tarball omits required file: ${rel}`)
    }
    for (const file of files) {
      if (forbidden.some((prefix) => file.startsWith(prefix))) problems.push(`tarball leaks development file: ${file}`)
    }
    if (report.size > 400 * 1024) problems.push(`tarball is ${report.size} B, budget is 400 KiB`)
    console.log(`tarball: ${report.filename ?? pkg.name + '-' + pkg.version + '.tgz'} · ${files.length} files · ${report.size} B packed / ${report.unpackedSize} B unpacked`)
  }
}

if (problems.length > 0) {
  console.error('pack:check failed:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log(`pack:check passed for ${pkg.name}@${pkg.version}`)

/**
 * Builds docs/demo.html: one self-contained, offline preview that mounts the
 * real client component and injects the same PULSE_CSS used in production.
 */
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
const stylesSource = await readFile(resolve(root, 'src/client/styles.ts'), 'utf8')
const match = stylesSource.match(/export const PULSE_CSS = `([\s\S]*?)`\r?\n/)
if (!match) throw new Error('could not extract PULSE_CSS from src/client/styles.ts')
const pulseCss = match[1]

const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/client/preview.tsx'],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
})

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>任务脉搏 TaskPulse · 交互预览</title>
  <meta name="description" content="${pkg.description}" />
  <style>${pulseCss}</style>
</head>
<body>
  <div id="root"></div>
  <noscript>需要启用 JavaScript 才能预览任务脉搏的交互效果。</noscript>
  <script>${js}</script>
</body>
</html>
`
await mkdir(resolve(root, 'docs'), { recursive: true })
const target = resolve(root, 'docs/demo.html')
await writeFile(target, html, 'utf8')
console.log(`built docs/demo.html (${Buffer.byteLength(html)} B, self-contained)`)

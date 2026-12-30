/**
 * Regenerate market/listing.json from package.json and icon.svg so the icon
 * and version can never drift from the package. Before submitting a release,
 * pin the pushed commit and real publish time via the two environment vars.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const icon = readFileSync(resolve(root, 'icon.svg')).toString('base64').replace(/\s+/g, '')
const commit = process.env.SOURCE_COMMIT_SHA || 'SOURCE_COMMIT_SHA'
const timestamp = Number(process.env.SOURCE_PUBLISH_TIMESTAMP || Math.floor(Date.now() / 1000))

const listing = {
  name: pkg.name,
  title: { zh: '任务脉搏 TaskPulse', en: 'TaskPulse — Live Task Progress' },
  description: {
    zh: '把待办清单、思考、工具调用、实时输出与耗时，汇成输入框上方的任务驾驶舱和底部进度胶囊；自动隐藏原生重复流水账，每次执行任务前自动亮起。',
    en: 'Turn todos, reasoning, tool calls, live output and elapsed time into one cockpit above the composer and a floating bottom capsule. Native duplicate trace rows are folded away automatically, and it lights up whenever a task starts.',
  },
  author: 'hexiaotan',
  homepage: pkg.homepage,
  repository: { url: pkg.repository.url },
  icon: `data:image/svg+xml;base64,${icon}`,
  metadata: {
    category: 'ui',
    labels: ['todo', 'progress', 'task-status', 'dock', 'productivity'],
  },
  versions: [
    {
      version: pkg.version,
      publishTimestamp: timestamp,
      source: { type: 'git', url: pkg.repository.url, commit },
      engines: { dsh: pkg.engines.dsh },
    },
  ],
}

mkdirSync(resolve(root, 'market'), { recursive: true })
writeFileSync(resolve(root, 'market/listing.json'), JSON.stringify(listing, null, 2) + '\n')
console.log(`market/listing.json: ${pkg.name}@${pkg.version}, commit=${commit}, timestamp=${timestamp}`)

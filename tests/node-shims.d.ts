/** Minimal typings for the two Node built-ins used by the bundle smoke test. */
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: string): string
}

declare module 'node:vm' {
  const vm: {
    runInNewContext(code: string, context: object, options?: { filename?: string }): unknown
  }
  export default vm
}

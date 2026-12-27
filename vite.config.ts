import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { NODES } from './src/core/live.ts'

/** Where the public record may be read from: the published copy and the BNB Chain nodes. */
const CONNECT = ["'self'", 'https://irham3.github.io', ...NODES].join(' ')

// Build only: the dev server injects inline styles that this policy would block.
const contentSecurityPolicy: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src ${CONNECT}; base-uri 'none'; form-action 'none'`,
      },
    },
  ],
}

// The published copy of the record, which every deployed page reads at run time.
const publishRecord: Plugin = {
  name: 'publish-record',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'flows.json', source: readFileSync('data/flows.json', 'utf8') })
  },
}

export default defineConfig({
  base: './',
  // The policy allows fonts from this origin only, so none may be inlined as data: URLs.
  build: {
    assetsInlineLimit: 0,
    // Three.js loads after the page works. In two files it stays under the bundler's size limit.
    rolldownOptions: {
      input: ['index.html', 'app.html', 'how-it-works.html'],
      output: { codeSplitting: { groups: [{ name: 'three-core', test: /three\.core/ }] } },
    },
  },
  plugins: [contentSecurityPolicy, publishRecord],
  optimizeDeps: { exclude: ['@anomaorg/arm-bindings'] },
})

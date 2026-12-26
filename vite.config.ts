import { defineConfig, type Plugin } from 'vite'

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
        content:
          "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'",
      },
    },
  ],
}

export default defineConfig({
  base: './',
  // The policy allows fonts from this origin only, so none may be inlined as data: URLs.
  build: {
    assetsInlineLimit: 0,
    // Three.js loads after the page works. In two files it stays under the bundler's size limit.
    rolldownOptions: {
      input: ['index.html', 'how-it-works.html'],
      output: { codeSplitting: { groups: [{ name: 'three-core', test: /three\.core/ }] } },
    },
  },
  plugins: [contentSecurityPolicy],
  optimizeDeps: { exclude: ['@anomaorg/arm-bindings'] },
})

import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'

/** Pide la escena 3D y la letra desde el principio, sin esperar a que arranque la página. */
const preload = (): Plugin => ({
  name: 'preload-scene',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      const tags: HtmlTagDescriptor[] = []
      for (const f of Object.values(bundle ?? {})) {
        if (f.type === 'chunk' && !f.isEntry) tags.push({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f.fileName}` }, injectTo: 'head' })
        if (/archivo-latin-wdth-normal.*woff2$/.test(f.fileName)) tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: `/${f.fileName}` }, injectTo: 'head' })
      }
      return tags
    },
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), preload()],
  build: {
    chunkSizeWarningLimit: 700, // Three.js pesa eso y ya va en su propio archivo
    // Aparte, para que una versión nueva de la página no obligue a bajarlo otra vez
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } },
  },
})

import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    'import.meta.env.VITE_PUBLIC_TITLE': JSON.stringify('Pwned Rewind'),
  },
  server: {
    host: '127.0.0.1',
    fs: { deny: ['.env', '.env.*', '**/*.{crt,pem}', '**/.git/**', '**/.local/**', '**/PROJECT.md', '**/AGENTS.md', '**/rewind-history.json'] },
  },
})

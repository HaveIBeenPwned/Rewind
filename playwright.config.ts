import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir:'tests',
  testMatch:'**/*.spec.ts',
  use:{baseURL:'http://127.0.0.1:5173'},
  webServer:{command:'npm run dev -- --port 5173 --strictPort',url:'http://127.0.0.1:5173',reuseExistingServer:true},
  projects:[{name:'Chromium',use:{browserName:'chromium'}},{name:'WebKit',use:{browserName:'webkit'}}],
})

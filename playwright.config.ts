import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'tests/browser',
  timeout:90_000,
  expect:{timeout:20_000},
  fullyParallel:false,
  workers:1,
  use:{
    baseURL:'http://127.0.0.1:3011',
    viewport:{width:1280,height:800},
    launchOptions:{
      executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
    },
  },
  webServer:{
    command:'npm start',
    url:'http://127.0.0.1:3011/health',
    env:{PORT:'3011',LITTLE_UNITS_DATA:'test-results/expeditions'},
    timeout:20_000,
  },
});

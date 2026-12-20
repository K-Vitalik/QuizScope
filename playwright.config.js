import {defineConfig} from '@playwright/test';
import path from 'node:path';
export default defineConfig({
 testDir:'./tests/e2e',workers:1,fullyParallel:false,
 timeout:35000,expect:{timeout:7000},
 use:{baseURL:'http://127.0.0.1:4188',headless:true,viewport:{width:1440,height:900},
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']}}:{})
 },
 webServer:{command:'npm run build && node server/index.js',url:'http://127.0.0.1:4188/api/health',reuseExistingServer:false,timeout:60000,env:{PORT:'4188',DATA_PROVIDER:'local',DATA_FILE:path.resolve('data','e2e-'+process.pid+'.json')}},
 reporter:'list'
});

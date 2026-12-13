import {defineConfig} from '@playwright/test';
import fs from 'node:fs';
const port=process.env.SHASPER_TEST_PORT??'3200';
const knownChrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
export default defineConfig({
 testDir:'./tests/e2e',timeout:240000,expect:{timeout:25000},workers:1,fullyParallel:false,retries:0,
 reporter:'list',
 use:{baseURL:'http://127.0.0.1:'+port,actionTimeout:15000,viewport:{width:1440,height:1000},launchOptions:{executablePath:process.env.SHASPER_CHROME_PATH??(fs.existsSync(knownChrome)?knownChrome:undefined),args:['--no-first-run']},trace:'retain-on-failure'},
});

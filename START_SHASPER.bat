@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or later and rerun this script. & pause & exit /b 1)
where npm.cmd >nul 2>&1 || (echo npm was not found. & pause & exit /b 1)
node -e "if(+process.versions.node.split('.')[0]<22) process.exit(1)" || (echo Node.js 22 or later is required. & pause & exit /b 1)
if not exist node_modules\next\package.json (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 (pause & exit /b 1)
)
node scripts/start-local.mjs %*
if errorlevel 1 (pause & exit /b 1)

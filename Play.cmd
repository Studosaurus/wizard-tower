@echo off
cd /d "%~dp0"
if not exist node_modules\ws\package.json call npm ci
if errorlevel 1 goto failed
if not exist dist\index.html call npm run build
if errorlevel 1 goto failed
echo Open http://127.0.0.1:4180/ in Chrome and keep this window open.
call npm start
if errorlevel 1 goto failed
exit /b
:failed
pause

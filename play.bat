@echo off
cd /d "%~dp0"
node -e "fetch('http://127.0.0.1:4174').then(r=>r.text()).then(t=>process.exit(t.includes('Blockshot')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 goto open
start "" /b cmd /c "timeout /t 1 /nobreak >nul & start http://127.0.0.1:4174"
node server.cjs
exit /b
:open
start "" http://127.0.0.1:4174

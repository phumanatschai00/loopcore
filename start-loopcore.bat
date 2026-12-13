@echo off
setlocal
title LOOPCORE Server (localhost:3000)
cd /d C:\loopcore-dev

echo [1/3] Checking local PostgreSQL 19 on port 5433...
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5433 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 goto :pg_ok
echo Starting PostgreSQL 19 on port 5433...
powershell -NoProfile -Command "$pidFile = 'C:\loopcore-pgdata\postmaster.pid'; if (Test-Path $pidFile) { $pgPid = (Get-Content $pidFile -First 1).Trim(); if ($pgPid -match '^\d+$' -and -not (Get-Process -Id ([int]$pgPid) -ErrorAction SilentlyContinue)) { Remove-Item $pidFile -Force -ErrorAction SilentlyContinue } }" >nul 2>&1
"D:\Program Files\PostgreSQL\19\bin\pg_ctl.exe" -D "C:\loopcore-pgdata" -l "C:\loopcore-dev\pg.log" -o "-p 5433 -h 127.0.0.1" -w start
if errorlevel 1 (
  echo [ERROR] Failed to start PostgreSQL 19 on port 5433.
  pause
  exit /b 1
)
:pg_ok

echo [2/3] Checking if LOOPCORE is already running on port 3000...
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>&1
if errorlevel 1 goto :need_server
echo LOOPCORE is already running at http://localhost:3000 - opening browser...
start "" http://localhost:3000
timeout /t 2 /nobreak >nul
exit /b 0

:need_server
echo [3/3] Checking production build status...
set "NEEDS_BUILD=0"
if not exist "C:\loopcore-dev\.next\BUILD_ID" set "NEEDS_BUILD=1"
if /I "%~1"=="--rebuild" set "NEEDS_BUILD=1"
if "%NEEDS_BUILD%"=="1" goto :do_build

powershell -NoProfile -Command "$b=(Get-Item 'C:\loopcore-dev\.next\BUILD_ID').LastWriteTime; $newer=Get-ChildItem 'C:\loopcore-dev\src','C:\loopcore-dev\next.config.ts' -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -gt $b } | Select-Object -First 1; if ($newer) { exit 1 } else { exit 0 }" >nul 2>&1
if errorlevel 1 set "NEEDS_BUILD=1"
if "%NEEDS_BUILD%"=="0" goto :start_prod

:do_build
echo Building latest LOOPCORE production bundle...
call npm run build
if errorlevel 1 (
  echo [ERROR] Production build failed.
  pause
  exit /b 1
)

:start_prod
echo Starting stable LOOPCORE server at http://localhost:3000 ...
start /b "" powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 60; $i++) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Milliseconds 500 }"
call npm run start
if errorlevel 1 (
  echo [ERROR] Server stopped unexpectedly.
  pause
)

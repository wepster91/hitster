@echo off
setlocal
title Hitster Kaartengenerator - gamesets
set PORT=3001
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is niet gevonden. Installeer Node.js 20 of nieuwer:
  echo   winget install OpenJS.NodeJS.LTS
  echo of download het via https://nodejs.org en start dit script daarna opnieuw.
  echo.
  pause
  exit /b 1
)

if not exist "server\public\index.html" (
  echo [1/3] Server-afhankelijkheden installeren...
  pushd server
  call npm install --no-audit --no-fund || goto :fout
  popd

  echo [2/3] Frontend bouwen...
  pushd web
  call npm install --no-audit --no-fund || goto :fout
  call npm run build || goto :fout
  popd

  echo [3/3] Bestanden klaarzetten...
  xcopy /e /i /y /q "web\dist" "server\public" >nul || goto :fout
)

echo.
echo De app draait op http://localhost:3001  (sluit dit venster om te stoppen)
echo.
start "" http://localhost:3001
cd server
node src\index.js
goto :eof

:fout
echo.
echo Er ging iets mis tijdens het installeren. Zie de melding hierboven.
pause
exit /b 1

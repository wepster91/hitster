@echo off
setlocal
title Top 2000 aanvullen
cd /d "%~dp0..\server"
if not exist node_modules (
  echo Start eerst een keer start-windows.bat.
  pause
  exit /b 1
)
echo Top 2000 aanvullen met nummers van Spotify
echo.
echo 1. Open de Spotify-app op deze pc (niet de website).
echo 2. Zoek de afspeellijst "NPO Radio 2 Top 2000 (2026)" van NPO Radio 2.
echo    Of plak deze link in de zoekbalk van Spotify:
echo    https://open.spotify.com/playlist/1DTzz7Nh2rJBnyFbjsH1Mh
echo 3. Klik op een nummer in de lijst.
echo 4. Druk op Ctrl+A en daarna op Ctrl+C.
echo 5. Kom terug naar dit venster en druk op een toets.
echo.
pause
set "LINKS=%TEMP%\top2000-links.txt"
powershell -NoProfile -Command "Get-Clipboard -Raw | Set-Content -Encoding UTF8 -LiteralPath $env:LINKS"
echo.
node tools\top2000-spotify.js "%LINKS%"
del "%LINKS%" 2>nul
echo.
pause

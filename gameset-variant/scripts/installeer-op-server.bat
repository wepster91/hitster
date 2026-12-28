@echo off
setlocal
title Hitster op Linux-server installeren
set "SERVER=192.168.2.38"
if not "%~1"=="" set "SERVER=%~1"
set "TAR=%SystemRoot%\System32\tar.exe"
set "PAKKET=%TEMP%\hitster-gameset.tgz"

where ssh >nul 2>nul
if errorlevel 1 (
  echo OpenSSH ontbreekt. Installeer het via Instellingen, Systeem, Optionele onderdelen, OpenSSH-client.
  goto :fout
)

echo Deze app wordt geinstalleerd op %SERVER%.
echo Je wachtwoord wordt twee of drie keer gevraagd. Tijdens het typen zie je niets.
echo.
:vraag
set "GEBRUIKER="
set /p "GEBRUIKER=Gebruikersnaam op de server: "
if not defined GEBRUIKER goto :vraag

echo.
echo [1/3] Inpakken...
"%TAR%" -czf "%PAKKET%" --exclude=node_modules --exclude=server/public --exclude=web/dist --exclude=server/data --exclude=.env -C "%~dp0.." . || goto :fout

echo [2/3] Kopieren naar de server...
scp "%PAKKET%" "%GEBRUIKER%@%SERVER%:hitster-gameset.tgz" || goto :fout

echo [3/3] Installeren...
ssh -t "%GEBRUIKER%@%SERVER%" "mkdir -p hitster-gameset && tar -xzf hitster-gameset.tgz -C hitster-gameset && rm hitster-gameset.tgz && bash hitster-gameset/scripts/install-linux.sh" || goto :fout

del "%PAKKET%"
echo.
pause
exit /b 0

:fout
if exist "%PAKKET%" del "%PAKKET%"
echo.
echo Het installeren is niet gelukt. Zie de melding hierboven.
pause
exit /b 1

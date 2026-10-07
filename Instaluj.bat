@echo off
title Instalacja Czasomierza
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Nie znaleziono Node.js.
  echo   Zainstaluj go ze strony https://nodejs.org i uruchom ten plik ponownie.
  echo.
  pause
  exit /b 1
)

echo.
echo   1. Uruchamiam Czasomierz w tle...
wscript "%~dp0Czasomierz.vbs" /tlo
timeout /t 2 /nobreak >nul

echo   2. Dodaje autostart (Czasomierz bedzie dzialal po kazdym wlaczeniu komputera)...
echo   3. Tworze skrot "Czasomierz" na pulpicie...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$sh = New-Object -ComObject WScript.Shell;" ^
  "$s = $sh.CreateShortcut([Environment]::GetFolderPath('Startup') + '\Czasomierz (w tle).lnk');" ^
  "$s.TargetPath = 'wscript.exe'; $s.Arguments = '\"%~dp0Czasomierz.vbs\" /tlo'; $s.WorkingDirectory = '%~dp0'; $s.IconLocation = '%~dp0ikona.ico'; $s.Save();" ^
  "$s = $sh.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Czasomierz.lnk');" ^
  "$s.TargetPath = 'wscript.exe'; $s.Arguments = '\"%~dp0Czasomierz.vbs\"'; $s.WorkingDirectory = '%~dp0'; $s.IconLocation = '%~dp0ikona.ico'; $s.Save()"

echo   4. Otwieram Czasomierz w przegladarce.
echo.
echo   Teraz kliknij niebieski przycisk "Zainstaluj" na gorze strony
echo   (albo ikonke z plusem po prawej stronie paska adresu)
echo   i zaznacz "Przypnij do paska zadan".
echo.
start "" http://localhost:4322
pause

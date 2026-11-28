@echo off
cd /d "%~dp0"
call npm ci
call npm run dist:win
echo.
echo Done. The installer is in the dist folder.
pause

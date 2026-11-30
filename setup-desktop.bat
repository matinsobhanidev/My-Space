@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Electron's download comes from GitHub, which is slow or blocked on some networks: use a mirror.
echo Installing Electron (one time, about 100 MB)...
call npm install
if errorlevel 1 ( echo. & echo Install failed. Turn a VPN on or off and run this file again. & pause & exit /b 1 )
echo.
echo Done. Starting the desktop app...
call npm run desktop

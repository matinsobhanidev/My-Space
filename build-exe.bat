@echo off
chcp 65001 >nul
cd /d "%~dp0"
call npm install
if errorlevel 1 ( echo Install failed. & pause & exit /b 1 )
call npm run pack
if errorlevel 1 ( echo Build failed. & pause & exit /b 1 )
echo.
echo Done. Your program is in:  dist\My Space-win32-x64\My Space.exe
echo You can copy that whole folder anywhere (USB stick, another PC) - no Node.js needed there.
explorer "dist"
pause

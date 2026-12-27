@echo off
chcp 65001 >nul
cd /d "%~dp0"
call npm run update:publish
if errorlevel 1 echo 发布未完成，请查看上面的提示。
pause

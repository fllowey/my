@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 goto bundled
node.exe server.cjs
goto done
:bundled
set "TOCHKA_NODE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1205-1369-0_26.1205.1369.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
if not exist "%TOCHKA_NODE%" goto missing
"%TOCHKA_NODE%" server.cjs
goto done
:missing
echo Для запуска нужен Node.js 20 или новее: https://nodejs.org/
:done
pause

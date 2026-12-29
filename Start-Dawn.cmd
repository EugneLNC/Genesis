@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
node --disable-warning=ExperimentalWarning start.mjs --dawn
set "rc=%errorlevel%"
if errorlevel 1 pause
popd
exit /b %rc%

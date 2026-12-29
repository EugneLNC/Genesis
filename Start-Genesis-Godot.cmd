@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if /i "%~1"=="--smoke" goto smoke
node --disable-warning=ExperimentalWarning start.mjs
set "rc=%errorlevel%"
if errorlevel 1 pause
goto done
:smoke
node --disable-warning=ExperimentalWarning start.mjs --smoke
set "rc=%errorlevel%"
:done
popd
exit /b %rc%

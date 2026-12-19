@echo off
setlocal EnableDelayedExpansion
echo Starting Orphic Task Manager Frontend...

rem Vite breaks when the project path contains '#' (e.g. E:\C#\...).
rem Map the project folder (parent of frontend) to a spare drive letter with SUBST
rem and run Vite from <drive>:\frontend. (Mapping frontend itself as a drive root
rem makes Vite's file watcher loop endlessly.)
for %%I in ("%~dp0.") do set "FRONTEND_DIR=%%~nxI"
for %%I in ("%~dp0..") do set "PROJECT_DIR=%%~fI"
set "DRIVE="

rem Reuse an existing mapping to the project folder if there is one.
for /f "tokens=1" %%D in ('subst ^| findstr /I /E /C:"=> %PROJECT_DIR%"') do (
    set "M=%%D"
    set "DRIVE=!M:~0,2!"
)

if not defined DRIVE (
    for %%L in (O P Q R S T U V W X Y Z) do (
        if not defined DRIVE if not exist %%L:\ (
            subst %%L: "%PROJECT_DIR%" && set "DRIVE=%%L:"
        )
    )
)

if not defined DRIVE (
    echo Could not map a drive letter. Move the project to a path without '#'.
    exit /b 1
)

echo Project mapped to %DRIVE%
cd /d %DRIVE%\%FRONTEND_DIR%

if not exist node_modules (
    echo Installing node dependencies...
    call npm install
)

echo Starting Vite Development Server on http://localhost:5173 ...
call npm run dev %*

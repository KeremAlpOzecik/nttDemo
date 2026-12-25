@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

set "PORT=4317"
set "URL=http://127.0.0.1:%PORT%"
set "HEALTH_URL=%URL%/api/health"

echo [PitchForge Studio] Baslatiliyor...

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [HATA] Node.js bulunamadi. Lutfen Node.js 20+ kurun.
    pause
    exit /b 1
)

if not exist "dist\index.html" (
    echo [PitchForge Studio] dist\ bulunamadi, uretim derlemesi yapiliyor...
    call npm.cmd run build
    if !ERRORLEVEL! neq 0 (
        echo [HATA] npm.cmd run build basarisiz oldu.
        pause
        exit /b 1
    )
)

powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri '%HEALTH_URL%' -TimeoutSec 2; if ($r.ok -eq $true) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %ERRORLEVEL% neq 0 (
    echo [PitchForge Studio] Yerel kopru sunucusu baslatiliyor: %URL%...
    start "PitchForge Studio Bridge" /min cmd /c "set PORT=%PORT%&& node server\localBridgeServer.mjs"

    set "READY=0"
    for /L %%i in (1,1,30) do (
        if !READY! equ 0 (
            powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri '%HEALTH_URL%' -TimeoutSec 1; if ($r.ok -eq $true) { exit 0 } else { exit 1 } } catch { exit 1 }"
            if !ERRORLEVEL! equ 0 (
                set "READY=1"
            ) else (
                powershell -NoProfile -Command "Start-Sleep -Milliseconds 500"
            )
        )
    )

    if !READY! neq 1 (
        echo [HATA] Yerel kopru sunucusu zamaninda hazir olmadi.
        pause
        exit /b 1
    )
) else (
    echo [PitchForge Studio] Mevcut yerel kopru sunucusu bulundu.
)

set "EDGE_EXE="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE (
    for /f "delims=" %%p in ('where msedge.exe 2^>nul') do (
        if not defined EDGE_EXE set "EDGE_EXE=%%p"
    )
)

if defined EDGE_EXE (
    echo [PitchForge Studio] Microsoft Edge uygulama modu aciliyor...
    start "" "!EDGE_EXE!" --app=!URL! --window-size=1440,900
) else (
    echo [PitchForge Studio] Varsayilan tarayici aciliyor...
    start "" "!URL!"
)

endlocal

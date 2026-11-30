@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   persona-worker :: live verification
echo ============================================================
echo.

set "URL=https://persona-worker.mengfanrui.workers.dev/"

echo --- [1/2] GET %URL% (health) ---
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try { $r = Invoke-RestMethod -Uri '%URL%' -TimeoutSec 25; $r | ConvertTo-Json -Depth 5 } catch { Write-Host ('ERR: ' + $_.Exception.Message) }"
echo.

echo --- [2/2] POST question (persona answer) ---
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$body = @{ question = '\u4f60\u505a\u8fc7\u4ec0\u4e48\u9879\u76ee\uff1f' } | ConvertTo-Json; try { $r = Invoke-RestMethod -Uri '%URL%' -Method Post -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 60; Write-Host ''; Write-Host ('ANSWER: ' + $r.answer) } catch { Write-Host ('ERR: ' + $_.Exception.Message) }"
echo.

echo ============================================================
echo   Expect: hasKey=True on step 1, and an answer on step 2
echo   that mentions Flappy Bird / RoboMaster / Muse.
echo ============================================================
endlocal

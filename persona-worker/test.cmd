@echo off
REM ============================================================
REM  persona-worker test (REQUIRES VPN / WARP / proxy)
REM  挂上梯子后跑这个，验证 Worker 在线 + DeepSeek 真实对话
REM  国内网络裸跑会一直 timeout 或 connection reset
REM ============================================================

setlocal
set URL=https://persona-worker.mengfanrui.workers.dev/

echo.
echo === [1/3] DNS resolution check ===
nslookup persona-worker.mengfanrui.workers.dev 1.0.0.1 2>nul | findstr /C:"Address:" | findstr /V "1.0.0.1"
if errorlevel 1 (
  echo   [WARN] DNS 看起来被污染了 —— 必须挂 VPN / WARP 再跑
)

echo.
echo === [2/3] Health check (GET /) ===
curl -sS --max-time 25 "%URL%"
echo.

echo.
echo === [3/3] Real QA (POST /) ===
curl -sS --max-time 40 -X POST "%URL%" -H "Content-Type: application/json" --data "{\"question\":\"你做过什么项目？\",\"history\":[]}"
echo.

echo.
echo === Done. ===
echo 如果 [2/3] 返回 {"ok":true,...} 且 [3/3] 返回了真·对话内容，
echo 就说明 Worker + DeepSeek 一切正常。
echo 如果都是 connection reset / timeout，说明梯子没挂好。
endlocal
pause

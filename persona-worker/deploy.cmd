@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   persona-worker :: deploy to Cloudflare Workers
echo ============================================================
echo.

REM --- Load token from .env.deploy.local if present (gitignored) ---
if exist ".env.deploy.local" (
  for /f "usebackq tokens=1,* delims==" %%A in (".env.deploy.local") do (
    if /i "%%A"=="CLOUDFLARE_API_TOKEN" set "CLOUDFLARE_API_TOKEN=%%B"
  )
)

if defined CLOUDFLARE_API_TOKEN (
  echo   Auth: CLOUDFLARE_API_TOKEN loaded - skipping browser login.
  echo.
) else (
  echo   No token found. Two options:
  echo     A^) run  set-token.cmd  once, then re-run this script.
  echo     B^) create a token at https://dash.cloudflare.com/profile/api-tokens
  echo        ^(template: "Edit Cloudflare Workers"^), then:
  echo          set CLOUDFLARE_API_TOKEN=your_token
  echo          deploy.cmd
  echo.
)

call npx wrangler deploy
if errorlevel 1 (
  echo.
  echo [ERROR] wrangler deploy failed.
  echo.
  echo Quick fixes:
  echo   1. Timeout or hang during "Uploading..." / "Logging in...":
  echo        Use an API token ^(set-token.cmd^) to skip browser OAuth.
  echo   2. Token rejected ^(9109 / 10000^):
  echo        Recreate it with the "Edit Cloudflare Workers" template.
  echo   3. Full logs:
  echo        %%APPDATA%%\com.deepexi.deepworks\deepworks-engine-data\config\.wrangler\logs\
  echo.
  exit /b 1
)

echo.
echo ============================================================
echo   Done. URL: https://persona-worker.mengfanrui.workers.dev/
echo ============================================================
endlocal

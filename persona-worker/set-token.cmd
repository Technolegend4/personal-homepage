@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   persona-worker :: save Cloudflare API token (one-time)
echo ============================================================
echo.
echo   Create one here (template: "Edit Cloudflare Workers"):
echo     https://dash.cloudflare.com/profile/api-tokens
echo.
echo   Paste the token below and press Enter.
echo   It will be saved to .env.deploy.local (gitignored, never committed).
echo.

set /p "TK=Token: "
if "%TK%"=="" (
  echo.
  echo [ERROR] empty token, nothing saved.
  exit /b 1
)

> ".env.deploy.local" echo CLOUDFLARE_API_TOKEN=%TK%

echo.
echo [OK] saved to .env.deploy.local
echo      Next time just run: deploy.cmd
echo.
endlocal

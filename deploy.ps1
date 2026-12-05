# Build and upload to Cloudflare Pages.
# Usage: open PowerShell in this folder, then run .\deploy.ps1
#
# Flow: node build.mjs -> dist/ -> upload dist/.
# Only the build output is uploaded, so .workbuddy, content/, themes/ and src/
# are never published.
#
# Change $Project to your own Pages project name.
# First run needs: npx wrangler login

$Project = "meeluu-site"
$Root    = Split-Path -Parent $MyInvocation.MyCommand.Path
$Dist    = Join-Path $Root "dist"

Write-Host "==> Build" -ForegroundColor Cyan
Push-Location $Root
node build.mjs
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed, upload aborted." -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

Write-Host ""
Write-Host "==> Upload $Dist" -ForegroundColor Cyan
# wrangler writes warnings to stderr; do not treat them as errors
$ErrorActionPreference = "Continue"
npx --yes wrangler pages deploy $Dist --project-name=$Project --branch=main

Write-Host ""
Write-Host "Done: https://me.xinxian-music.xyz/" -ForegroundColor Green

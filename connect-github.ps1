# Connects this folder to a GitHub repository and uploads it.
#
# 1. Create an EMPTY repository on github.com (no README), e.g. "ealc145-museum".
# 2. Run, from this folder:
#      powershell -ExecutionPolicy Bypass -File .\connect-github.ps1 https://github.com/YOUR-USERNAME/ealc145-museum.git
# 3. On GitHub: Settings -> Pages -> "Deploy from a branch" -> main / (root) -> Save.
#    Your site will be at https://YOUR-USERNAME.github.io/ealc145-museum/ in a minute or two.
param([Parameter(Mandatory = $true)][string]$RepoUrl)

Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)

if (-not (Test-Path .git)) { git init -b main | Out-Null }
git add -A
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { git commit -m "Update museum" | Out-Null }

$existing = git remote 2>$null
if ($existing -contains 'origin') { git remote set-url origin $RepoUrl } else { git remote add origin $RepoUrl }
git branch -M main
git push -u origin main

if ($LASTEXITCODE -eq 0) {
  $m = [regex]::Match($RepoUrl, 'github\.com[:/]([^/]+)/([^/.]+)')
  if ($m.Success) {
    Write-Host ""
    Write-Host "Uploaded! Now turn on GitHub Pages:"
    Write-Host "  https://github.com/$($m.Groups[1].Value)/$($m.Groups[2].Value)/settings/pages"
    Write-Host "  Source: Deploy from a branch -> main -> / (root) -> Save"
    Write-Host "Your site will be at: https://$($m.Groups[1].Value).github.io/$($m.Groups[2].Value)/"
  }
}

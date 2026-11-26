# scripts/build-apk.ps1 — build an installable Android .apk in Expo's cloud.
#
# Run from the app folder:   & '.\scripts\build-apk.ps1'
#
# Logging in: if `eas login` works for you, it is used. Otherwise paste an Expo
# access token (expo.dev → Account settings → Access tokens) at the prompt. The
# token is hidden while you paste, used only for this one run and never saved.
#
# The "preview" profile in eas.json decides what the APK connects to
# (EXPO_PUBLIC_API_URL). When it finishes, the .apk download link is printed.

$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

if (-not $env:EXPO_TOKEN) {
    $loggedIn = (npx --yes eas-cli@latest whoami 2>$null | Select-Object -Last 1)
    if (-not $loggedIn -or $loggedIn -match 'Not logged in') {
        Write-Host ''
        Write-Host 'Paste your Expo access token and press Enter (it will not be shown):' -ForegroundColor Cyan
        $secure = Read-Host -AsSecureString
        $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        try { $env:EXPO_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
        finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
        if (-not $env:EXPO_TOKEN) { Write-Host 'No token entered, stopping.' -ForegroundColor Red; exit 1 }
    }
}

try {
    Write-Host ''
    Write-Host '== Checking the Expo account ==' -ForegroundColor Cyan
    npx --yes eas-cli@latest whoami
    if ($LASTEXITCODE -ne 0) { throw 'Expo did not accept the login. Check the token and try again.' }

    # First run only: register the app as a project in the Expo account named in
    # app.json ("owner"). This saves the project ID into app.json; commit it.
    $app = Get-Content 'app.json' -Raw | ConvertFrom-Json
    if (-not $app.expo.extra.eas.projectId) {
        Write-Host ''
        Write-Host "== Registering the app in the Expo account '$($app.expo.owner)' ==" -ForegroundColor Cyan
        npx --yes eas-cli@latest init --non-interactive --force
        if ($LASTEXITCODE -ne 0) { throw 'Could not register the app with Expo. The messages above say why.' }
    }

    Write-Host ''
    Write-Host '== Building the APK in Expo''s cloud (usually 10-25 minutes) ==' -ForegroundColor Cyan
    Write-Host 'The first build also creates the app''s signing key; Expo stores it in your account.' -ForegroundColor Yellow
    npx --yes eas-cli@latest build --platform android --profile preview --non-interactive
    if ($LASTEXITCODE -ne 0) { throw 'The build did not finish. The messages above say why.' }

    Write-Host ''
    Write-Host 'Done. Download the .apk from the link above (it ends in .apk).' -ForegroundColor Green
}
finally {
    # Forget the token as soon as this run ends
    Remove-Item Env:EXPO_TOKEN -ErrorAction SilentlyContinue
}

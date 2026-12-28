# Windows PowerShell 5.1 or PowerShell 7. Run locally, never paste credentials into chat.
$ErrorActionPreference = 'Stop'
$api = 'https://api.supabase.com/v1/projects/ceqlxqsuoqcrdlbymdqm/config/auth'
$site = 'https://mindflayer1705.github.io/CareerPilot-AI/'
function Read-PrivateValue($Label) {
    $secret = Read-Host $Label -AsSecureString
    if (!$secret.Length) { throw 'Missing credential' }
    return [System.Net.NetworkCredential]::new('', $secret).Password
}
function Set-CareerPilotAuth {
    Write-Host 'CareerPilot Mumbai - updates email redirects and optional providers.'
    Write-Host 'Create a short-lived Supabase access token at https://supabase.com/dashboard/account/tokens'
    $headers = @{Authorization = 'Bearer ' + (Read-PrivateValue 'Supabase personal access token')}
    $current = Invoke-RestMethod -Uri $api -Headers $headers -Method Get -MaximumRedirection 0
    $urls = @($site, "${site}docs/", "${site}?cp-auth=recovery", "${site}docs/?cp-auth=recovery")
    $urls += @($current.uri_allow_list -split ',' | Where-Object { $_ })
    $changes = @{
        site_url = "${site}docs/"
        uri_allow_list = ($urls | Select-Object -Unique) -join ','
        mailer_autoconfirm = $false
    }
    if ((Read-Host 'Connect a verified SMTP email sender now? [y/N]') -eq 'y') {
        $changes.smtp_host = Read-Host 'SMTP hostname'
        $changes.smtp_port = Read-Host 'SMTP port (usually 587)'
        $changes.smtp_admin_email = Read-Host 'Verified sender email'
        $changes.smtp_sender_name = 'CareerPilot'
        $changes.smtp_user = Read-Host 'SMTP username'
        $changes.smtp_pass = Read-PrivateValue 'SMTP password or provider API key'
    }
    Write-Host 'Google web client redirect URI: https://ceqlxqsuoqcrdlbymdqm.supabase.co/auth/v1/callback'
    if ((Read-Host 'Connect a Google web OAuth client now? [y/N]') -eq 'y') {
        $changes.external_google_client_id = Read-Host 'Google client ID'
        $changes.external_google_secret = Read-PrivateValue 'Google client secret'
        $changes.external_google_enabled = $true
    }
    $null = Invoke-RestMethod -Uri $api -Headers $headers -Method Patch -ContentType 'application/json' -Body ($changes | ConvertTo-Json) -MaximumRedirection 0
    $result = Invoke-RestMethod -Uri $api -Headers $headers -Method Get -MaximumRedirection 0
    if ($result.site_url -ne $changes.site_url -or $result.mailer_autoconfirm) { throw 'Settings mismatch' }
    foreach ($url in $urls) {
        if ($url -notin ($result.uri_allow_list -split ',')) { throw 'Missing redirect' }
    }
    if ($changes.smtp_host -and $result.smtp_host -ne $changes.smtp_host) { throw 'SMTP mismatch' }
    if ($changes.external_google_enabled -and !$result.external_google_enabled) { throw 'Google mismatch' }
    Write-Host 'Redirects verified. Google enabled:' $result.external_google_enabled 'Custom SMTP configured:' ([bool]$result.smtp_host)
    Write-Host 'Test email delivery, recovery and sign-in at' $changes.site_url
}
try { Set-CareerPilotAuth }
catch { Write-Warning 'Setup could not be verified. Check project settings and credentials in Supabase.' }
finally { Write-Host 'Revoke the temporary access token now.' }

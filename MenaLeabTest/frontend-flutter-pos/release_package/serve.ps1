# KAKNNEA POS — local static file server for the Flutter web build.
# Uses only System.Net.HttpListener (built into Windows/.NET) so nothing
# needs to be installed on the client machine — no Python, no Node.js.
#
# The web build in .\web already has the production API URL
# (https://meanleap.kaknnea.com) compiled in, so this only ever serves
# static files locally; every API call the app makes goes straight to the
# VPS over the internet.

$port = 8000
$root = Join-Path $PSScriptRoot "web"

$Host.UI.RawUI.WindowTitle = "KAKNNEA POS - local server"

if (-not (Test-Path $root)) {
    Write-Host "ERROR: '$root' not found. Keep serve.ps1 next to the 'web' folder." -ForegroundColor Red
    exit 1
}

$mimeMap = @{
    ".html"        = "text/html"
    ".htm"         = "text/html"
    ".js"          = "application/javascript"
    ".mjs"         = "application/javascript"
    ".json"        = "application/json"
    ".css"         = "text/css"
    ".png"         = "image/png"
    ".jpg"         = "image/jpeg"
    ".jpeg"        = "image/jpeg"
    ".gif"         = "image/gif"
    ".ico"         = "image/x-icon"
    ".svg"         = "image/svg+xml"
    ".wasm"        = "application/wasm"
    ".otf"         = "font/otf"
    ".ttf"         = "font/ttf"
    ".woff"        = "font/woff"
    ".woff2"       = "font/woff2"
    ".webmanifest" = "application/manifest+json"
    ".map"         = "application/json"
    ".txt"         = "text/plain"
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
} catch [System.Net.HttpListenerException] {
    # Some Windows machines require reserving the URL (or running elevated)
    # before a non-admin process can bind even a loopback port — depends on
    # local policy/prior netsh reservations, which varies machine to
    # machine. If this is why Start() failed (Win32 error 5 = access
    # denied) and we're not elevated yet, relaunch ourselves once via UAC
    # instead of just failing, so the double-click experience still works
    # without the client needing to know any of this.
    $accessDenied = $_.Exception.ErrorCode -eq 5
    $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent()
    $isAdmin = ([Security.Principal.WindowsPrincipal]$currentUser).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)

    if ($accessDenied -and -not $isAdmin) {
        Write-Host "Requesting administrator permission to start the local server (one-time UAC prompt)..."
        try {
            Start-Process powershell -Verb RunAs -ArgumentList @(
                "-NoProfile", "-ExecutionPolicy", "Bypass",
                "-File", "`"$PSCommandPath`""
            ) -Wait
        } catch {
            Write-Host "Administrator permission was not granted, so the server could not start." -ForegroundColor Red
        }
        exit 0
    }

    Write-Host "ERROR: could not start the local server on port $port." -ForegroundColor Red
    Write-Host "Another program may already be using that port, or permission was denied. Details:" -ForegroundColor Red
    Write-Host $_.Exception.Message
    exit 1
}

Write-Host "========================================================="
Write-Host " KAKNNEA POS is running at: $prefix"
Write-Host " Keep this window open while you use the app."
Write-Host " Close this window (or press Ctrl+C) to stop the server."
Write-Host "========================================================="

Start-Process $prefix

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
    } catch {
        break
    }
    $request = $context.Request
    $response = $context.Response
    try {
        $localPath = $request.Url.LocalPath
        if ($localPath -eq "/") { $localPath = "/index.html" }
        $relative = $localPath.TrimStart('/') -replace '/', [System.IO.Path]::DirectorySeparatorChar
        $filePath = Join-Path $root $relative

        # Flutter's router uses client-side routing — an unknown path (e.g.
        # a deep link) should still fall back to index.html rather than 404.
        if (-not (Test-Path $filePath -PathType Leaf)) {
            $filePath = Join-Path $root "index.html"
        }

        $ext = [System.IO.Path]::GetExtension($filePath)
        $contentType = $mimeMap[$ext]
        if (-not $contentType) { $contentType = "application/octet-stream" }

        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $response.ContentType = $contentType
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch {
        try {
            $response.StatusCode = 500
        } catch {}
    } finally {
        $response.OutputStream.Close()
    }
}

$listener.Stop()

# Stream Surfer home hub (Windows). Serves the app on your home Wi-Fi and tells your Fire TV
# stick to open a show when you tap Play with "On TV" picked. Separate from Pulse.
# Runs with Windows PowerShell 5.1 and adb. No other installs.
param([switch]$Test)
$ErrorActionPreference = 'Continue'  # adb writes to stderr; don't let that stop the hub
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Www = Join-Path $Here 'www'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# ---------- settings (hub-config.txt) ----------
$Cfg = @{ PORT = '8765'; FIRE_TV_IP = ''; ADB_PATH = ''; SITE = 'https://supernalbroom61.github.io/stream-surfer/' }
$CfgFile = Join-Path $Here 'hub-config.txt'
if (Test-Path $CfgFile) {
  foreach ($line in Get-Content $CfgFile) {
    if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$') { $Cfg[$Matches[1]] = $Matches[2] }
  }
}
$Port = [int]$Cfg.PORT
function Log($msg) { $t = Get-Date -Format 'HH:mm:ss'; Write-Host "[$t] $msg"; Add-Content -Path (Join-Path $Here 'hub-log.txt') -Value "[$t] $msg" }

# ---------- adb ----------
function Find-Adb {
  if ($Cfg.ADB_PATH -and (Test-Path $Cfg.ADB_PATH)) { return $Cfg.ADB_PATH }
  $c = Get-Command adb -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $spots = @("$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe", 'C:\platform-tools\adb.exe', 'C:\adb\adb.exe',
             "$env:USERPROFILE\platform-tools\adb.exe", "$env:USERPROFILE\Downloads\platform-tools\adb.exe",
             "$env:USERPROFILE\Desktop\platform-tools\adb.exe", "$env:USERPROFILE\Documents\platform-tools\adb.exe")
  foreach ($s in $spots) { if (Test-Path $s) { return $s } }
  foreach ($d in @("$env:USERPROFILE\Desktop", "$env:USERPROFILE\Downloads", "$env:USERPROFILE\Documents")) {
    if (Test-Path $d) {
      $f = Get-ChildItem -Path $d -Filter adb.exe -Recurse -Depth 3 -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($f) { return $f.FullName }
    }
  }
  return $null
}
$Adb = Find-Adb
$Serial = $null
function Run-Adb([string[]]$a) {
  $all = @(); if ($Serial) { $all += @('-s', $Serial) }; $all += $a
  $out = & $Adb @all 2>&1 | ForEach-Object { "$_" } | Out-String
  return $out.Trim()
}
function Connect-Tv {
  if (-not $Adb) { return $false }
  if ($Cfg.FIRE_TV_IP) {
    $script:Serial = $null
    $r = & $Adb connect "$($Cfg.FIRE_TV_IP):5555" 2>&1 | ForEach-Object { "$_" } | Out-String
    if ($r -match 'connected') { $script:Serial = "$($Cfg.FIRE_TV_IP):5555" }
  } else {
    $lines = @((& $Adb devices 2>&1 | ForEach-Object { "$_" } | Out-String) -split "`r?`n" | Where-Object { $_ -match '\tdevice$' })
    if ($lines) { $script:Serial = ($lines[0] -split "`t")[0] }
  }
  if (-not $Serial) { return $false }
  $state = Run-Adb @('get-state')
  return ($state.Trim() -eq 'device')
}

# ---------- services ----------
# Package names are matched by keyword on the stick (not confirmed on a real Fire TV).
$SvcMap = [ordered]@{
  netflix     = @{ name='Netflix';     hosts=@('netflix.com');                          pkg=@('com.netflix.ninja','netflix') }
  hbomax      = @{ name='HBO Max';     hosts=@('hbomax.com','max.com','hbo.com');       pkg=@('com.wbd.stream','hbomax','com.hbo') }
  hulu        = @{ name='Hulu';        hosts=@('hulu.com');                             pkg=@('com.hulu.livingroomplus','com.hulu.plus','hulu') }
  peacock     = @{ name='Peacock';     hosts=@('peacocktv.com');                        pkg=@('com.peacocktv','peacock') }
  prime       = @{ name='Prime Video'; hosts=@('primevideo.com','amazon.com');          pkg=@('com.amazon.firebat','com.amazon.avod','primevideo') }
  appletv     = @{ name='Apple TV';    hosts=@('tv.apple.com');                         pkg=@('com.apple.atve','appletv') }
  paramount   = @{ name='Paramount+';  hosts=@('paramountplus.com');                    pkg=@('com.cbs.ott','paramount') }
  crunchyroll = @{ name='Crunchyroll'; hosts=@('crunchyroll.com');                      pkg=@('com.crunchyroll','crunchyroll') }
}
$Pkgs = @{}
function Find-Packages {
  $script:Pkgs = @{}
  $list = (Run-Adb @('shell', 'pm', 'list', 'packages')) -split "`r?`n" | ForEach-Object { $_ -replace '^package:', '' }
  foreach ($k in $SvcMap.Keys) {
    foreach ($want in $SvcMap[$k].pkg) {
      $hit = $list | Where-Object { $_ -eq $want } | Select-Object -First 1
      if (-not $hit) { $hit = $list | Where-Object { $_ -like "*$want*" } | Select-Object -First 1 }
      if ($hit) { $script:Pkgs[$k] = $hit.Trim(); break }
    }
  }
}
function Url-Ok([string]$url, [string]$svc) {
  if (-not $SvcMap.Contains($svc)) { return $false }
  if ($url -notmatch '^https://[A-Za-z0-9.\-]+(/[A-Za-z0-9._~:/?#\[\]@!$&()*+,;=%\-]*)?$') { return $false }
  try { $h = ([Uri]$url).Host -replace '^www\.', '' } catch { return $false }
  foreach ($ok in $SvcMap[$svc].hosts) { if ($h -eq $ok -or $h.EndsWith(".$ok")) { return $true } }
  return $false
}
# Open a title on the TV: the show's own link first, then the service's app.
function Play-OnTv([string]$svc, [string]$url, [bool]$exact) {
  if (-not $Adb) { return @{ ok=$false; message="The hub can't find adb on this PC. Set ADB_PATH in hub-config.txt." } }
  if (-not (Connect-Tv)) { return @{ ok=$false; message="The hub can't reach your Fire TV. Check that it's on and on the same Wi-Fi." } }
  if (-not (Url-Ok $url $svc)) { return @{ ok=$false; message='That link was not allowed.' } }
  if ($Pkgs.Count -eq 0) { Find-Packages }
  $name = $SvcMap[$svc].name; $pkg = $Pkgs[$svc]
  if (-not $pkg) { return @{ ok=$false; message="$name isn't installed on your Fire TV." } }
  $tries = @()
  if ($svc -eq 'netflix' -and $url -match '/title/(\d+)') { $tries += "am start -a android.intent.action.VIEW -d netflix://title/$($Matches[1]) -p $pkg" }
  if ($exact) { $tries += "am start -a android.intent.action.VIEW -d '$url' -p $pkg" }
  foreach ($cmd in $tries) {
    $out = Run-Adb @('shell', $cmd)
    Log "$name try: $cmd -> $($out -replace '\s+', ' ')"
    if ($out -notmatch 'Error|Exception|unable|not found|does not exist') {
      return @{ ok=$true; how='exact'; message="Started on your TV in $name." }
    }
  }
  $out = Run-Adb @('shell', "monkey -p $pkg -c android.intent.category.LEANBACK_LAUNCHER 1")
  if ($out -match 'No activities found') { $out = Run-Adb @('shell', "monkey -p $pkg -c android.intent.category.LAUNCHER 1") }
  Log "$name app open: $($out -replace '\s+', ' ')"
  if ($out -match 'Events injected') {
    if ($exact) { $m = "Opened $name on your TV, but not the exact show. Pick it in the app." } else { $m = "Opened $name on your TV. Pick the show in the app." }
    return @{ ok=$true; how='app'; message=$m }
  }
  return @{ ok=$false; message="Your Fire TV didn't open $name." }
}

# ---------- address on home Wi-Fi ----------
function Get-LanIp {
  try {
    $c = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
    if ($c) { return $c.IPv4Address[0].IPAddress }
  } catch {}
  $a = [Net.Dns]::GetHostAddresses([Net.Dns]::GetHostName()) | Where-Object { $_.AddressFamily -eq 'InterNetwork' -and $_.ToString() -notlike '169.254*' -and $_.ToString() -ne '127.0.0.1' } | Select-Object -First 1
  if ($a) { return $a.ToString() }
  return '127.0.0.1'
}

# ---------- test mode ----------
if ($Test) {
  Write-Host "Stream Surfer TV test`n"
  if ($Adb) { Write-Host "adb: $Adb" } else { Write-Host "adb: NOT FOUND. Put its path in hub-config.txt as ADB_PATH=..."; Read-Host 'Press Enter to close'; exit 1 }
  if (Connect-Tv) { Write-Host "Fire TV: connected ($Serial)" } else { Write-Host "Fire TV: NOT CONNECTED. Put its IP in hub-config.txt as FIRE_TV_IP=... (Fire TV: Settings > My Fire TV > About > Network)"; Read-Host 'Press Enter to close'; exit 1 }
  Find-Packages
  Write-Host ''
  foreach ($k in $SvcMap.Keys) { if ($Pkgs[$k]) { $p = $Pkgs[$k] } else { $p = 'not installed' }; Write-Host ("{0,-12} {1}" -f $SvcMap[$k].name, $p) }
  $samples = [ordered]@{ netflix = 'https://www.netflix.com/title/80057281' }
  Write-Host "`nFor each service, the TV should open the app (Netflix should open Stranger Things)."
  foreach ($k in $SvcMap.Keys) {
    if (-not $Pkgs[$k]) { continue }
    $ans = Read-Host "Try $($SvcMap[$k].name)? Enter = yes, s = skip"
    if ($ans -eq 's') { continue }
    if ($samples.Contains($k)) { $r = Play-OnTv $k $samples[$k] $true } else { $r = Play-OnTv $k "https://$($SvcMap[$k].hosts[0])/" $false }
    Write-Host "  -> $($r.message)"
    $seen = Read-Host '  What did the TV show? (type a few words, or Enter)'
    Add-Content -Path (Join-Path $Here 'test-results.txt') -Value "$(Get-Date -Format s) $($SvcMap[$k].name): $($r.message) | TV showed: $seen"
    Start-Sleep -Seconds 1
    Run-Adb @('shell', 'input keyevent KEYCODE_HOME') | Out-Null
  }
  Write-Host "`nSaved to test-results.txt"
  Read-Host 'Press Enter to close'
  exit 0
}

# ---------- update the app files from the website ----------
New-Item -ItemType Directory -Force -Path $Www | Out-Null
foreach ($f in @('index.html','app.js','data.js','manifest.json','icon-180.png','icon-512.png','catalog.json')) {
  try { Invoke-WebRequest -Uri ($Cfg.SITE + $f) -OutFile (Join-Path $Www $f) -UseBasicParsing -TimeoutSec 15 } catch { if ($f -ne 'catalog.json') { Log "Using saved copy of $f" } }
}

# ---------- web server ----------
$Ip = Get-LanIp
$Types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.png'='image/png'; '.svg'='image/svg+xml' }
function Send($stream, [int]$code, [string]$type, [byte[]]$body) {
  $reason = @{200='OK';204='No Content';400='Bad Request';403='Forbidden';404='Not Found'}[$code]
  $head = "HTTP/1.1 $code $reason`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($head); $stream.Write($hb, 0, $hb.Length); if ($body.Length) { $stream.Write($body, 0, $body.Length) }
}
function SendJson($stream, $obj) { Send $stream 200 'application/json; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Compress))) }
function Is-Private([string]$a) { return ($a -like '192.168.*' -or $a -like '10.*' -or $a -like '127.*' -or $a -match '^172\.(1[6-9]|2\d|3[01])\.') }
$ConnectPage = @"
<!DOCTYPE html><html><head><meta charset="utf-8"><title>Stream Surfer hub</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<style>body{margin:0;background:#03192A;color:#E9F8F7;font:18px/1.5 Segoe UI,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:18px;text-align:center}#q{background:#fff;padding:16px;border-radius:12px}b{color:#86EFAC}</style></head>
<body><h1>Stream Surfer hub is running</h1><div id="q"></div><p>Scan this with your iPhone camera, then in Safari tap Share and <b>Add to Home Screen</b>.<br>Or open <b>http://${Ip}:$Port/</b></p>
<p>Keep this window's black hub window open while you watch.</p>
<script>new QRCode(document.getElementById('q'),{text:'http://${Ip}:$Port/',width:240,height:240})</script></body></html>
"@

$tvOk = Connect-Tv
if ($tvOk) { Find-Packages }
$listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Any, $Port)
$listener.Start()
Log "Stream Surfer hub is running at http://${Ip}:$Port/  (Fire TV connected: $tvOk)"
Log 'Leave this window open. Press Ctrl+C to stop.'
Start-Process "http://localhost:$Port/connect"

while ($true) {
  if (-not $listener.Pending()) { Start-Sleep -Milliseconds 50; continue }
  $client = $listener.AcceptTcpClient()
  try {
    $client.ReceiveTimeout = 5000
    $remote = $client.Client.RemoteEndPoint.Address.ToString() -replace '^::ffff:', ''
    $stream = $client.GetStream()
    $reader = New-Object IO.StreamReader($stream, [Text.Encoding]::UTF8, $false, 4096, $true)
    $first = $reader.ReadLine()
    if (-not $first) { continue }
    $len = 0
    while ($true) { $h = $reader.ReadLine(); if ([string]::IsNullOrEmpty($h)) { break }; if ($h -match '^Content-Length:\s*(\d+)') { $len = [int]$Matches[1] } }
    $parts = $first -split ' '; $method = $parts[0]; $path = ($parts[1] -split '\?')[0]
    if (-not (Is-Private $remote)) { Send $stream 403 'text/plain' ([Text.Encoding]::ASCII.GetBytes('Home network only')); continue }
    if ($method -eq 'GET' -and $path -eq '/api/status') {
      SendJson $stream @{ hub=$true; tv=[bool](Connect-Tv) }
    } elseif ($method -eq 'POST' -and $path -eq '/api/play') {
      $sb = New-Object Text.StringBuilder; $buf = New-Object char[] 1024
      while ([Text.Encoding]::UTF8.GetByteCount($sb.ToString()) -lt $len -and $len -lt 20000) { $n = $reader.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; [void]$sb.Append($buf, 0, $n) }
      try { $req = $sb.ToString() | ConvertFrom-Json } catch { $req = $null }
      if (-not $req) { SendJson $stream @{ ok=$false; message='Bad request.' } }
      else { Log "Play: $($req.title) on $($req.svc)"; SendJson $stream (Play-OnTv ([string]$req.svc) ([string]$req.url) ([bool]$req.exact)) }
    } elseif ($method -eq 'GET' -and $path -eq '/connect') {
      Send $stream 200 'text/html; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes($ConnectPage))
    } elseif ($method -eq 'GET') {
      if ($path -eq '/') { $path = '/index.html' }
      $rel = $path.TrimStart('/')
      $file = Join-Path $Www $rel
      if ($rel -notmatch '^[A-Za-z0-9._-]+$' -or -not (Test-Path $file -PathType Leaf)) { Send $stream 404 'text/plain' ([Text.Encoding]::ASCII.GetBytes('Not found')) }
      else { $ext = [IO.Path]::GetExtension($file); $t = $Types[$ext]; if (-not $t) { $t = 'application/octet-stream' }; Send $stream 200 $t ([IO.File]::ReadAllBytes($file)) }
    } else { Send $stream 404 'text/plain' ([Text.Encoding]::ASCII.GetBytes('Not found')) }
  } catch { Log "Error: $($_.Exception.Message)" }
  finally { $client.Close() }
}

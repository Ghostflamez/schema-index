param([string]$NodeVersion='22.19.0',[string]$PythonVersion='3.11.9')
$ErrorActionPreference='Stop'
trap {
    [Console]::Error.WriteLine("Portable build failed at line $($_.InvocationInfo.ScriptLineNumber): " + $_.Exception.Message)
    exit 1
}
[System.AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ProgressPreference='SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$root=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (!(Test-Path -LiteralPath "$root\ml\marathon_ml\__main__.py")) { throw 'Build requires ml/marathon_ml' }
$versions=@{}
foreach ($line in Get-Content -LiteralPath "$root\ml\requirements.txt" -Encoding UTF8) {
    if ($line -match '^\s*(numpy|pillow)\s*==\s*([0-9]+(?:\.[0-9]+)+)\s*(?:#.*)?$') {
        $versions[$Matches[1]]=$Matches[2]
    }
}
foreach ($name in 'numpy','pillow') {
    if (!$versions[$name]) { throw "Expected a pinned version of $name in ml/requirements.txt" }
}
$out=Join-Path $PSScriptRoot 'out'
$stage=Join-Path $out ([Guid]::NewGuid().ToString('N'))
$package=Join-Path $stage 'SchemaIndex'
New-Item -ItemType Directory -Path $package,"$package\userdata","$package\wheels","$package\server","$package\ml" -Force | Out-Null
function Get-BuildFile([string]$Url,[string]$Path,[string]$Hash) {
    Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Path
    if ($Hash -and (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $Hash) { throw "Digest mismatch: $Url" }
}
$base="https://nodejs.org/dist/v$NodeVersion"
$sums=(Invoke-RestMethod "$base/SHASUMS256.txt")
$hash=($sums -split '\r?\n' | Where-Object { $_.Trim().EndsWith(' win-x64/node.exe') }) -split '\s+'
if (!$hash[0]) { throw 'Missing Node SHA256' }
Get-BuildFile "$base/win-x64/node.exe" "$package\node.exe" $hash[0]
Get-BuildFile "https://www.python.org/ftp/python/$PythonVersion/python-$PythonVersion-embed-amd64.zip" "$stage\python.zip"
Expand-Archive -LiteralPath "$stage\python.zip" -DestinationPath "$package\python"
Add-Content -LiteralPath "$package\python\python311._pth" -Value @('','..\ml','..\userdata\site-packages','import site') -Encoding ASCII
foreach ($name in 'numpy','pillow') {
    $spec="$name/$($versions[$name])"
    Write-Host "Fetching $spec"
    $metadata=Invoke-RestMethod -Uri "https://pypi.org/pypi/$spec/json"
    $wheel=$metadata.urls | Where-Object { $_.filename -like '*-cp311-cp311-win_amd64.whl' } | Select-Object -First 1
    if (!$wheel) { throw "No wheel for $spec" }
    $path=Join-Path "$package\wheels" $wheel.filename
    Get-BuildFile $wheel.url $path $wheel.digests.sha256
}
New-Item -ItemType Directory -Path "$package\web" | Out-Null
Get-ChildItem -LiteralPath "$root\web" | Where-Object { $_.Name -ne 'vendor' } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination "$package\web" -Recurse
}
& "$PSScriptRoot\vendor.ps1" -Destination "$package\web\vendor"
New-Item -ItemType Directory -Path "$package\deploy" -Force | Out-Null
Copy-Item -LiteralPath "$root\deploy\migrations.json" -Destination "$package\deploy"
foreach ($name in 'src','license','admin') { Copy-Item -LiteralPath "$root\server\$name" -Destination "$package\server" -Recurse }
foreach ($name in 'marathon_ml','models\initial','eval','requirements.txt') {
    $dest="$package\ml"
    if ($name -eq 'models\initial') { $dest=(New-Item -ItemType Directory -Path "$package\ml\models").FullName }
    Copy-Item -LiteralPath "$root\ml\$name" -Destination $dest -Recurse -Exclude '__pycache__','*.pyc'
}
Copy-Item -LiteralPath "$root\LICENSE","$root\THIRD_PARTY_NOTICES.md","$PSScriptRoot\launcher.mjs" -Destination $package
$bat=[string][char]0x542f+[char]0x52a8+'.bat'
Set-Content -LiteralPath (Join-Path $package $bat) -Encoding ASCII -Value @('@echo off','cd /d "%~dp0"','"%~dp0node.exe" "%~dp0launcher.mjs"','if errorlevel 1 pause')
& "$package\node.exe" "$package\launcher.mjs" --prepare
if ($LASTEXITCODE) { throw 'Embedded Python installation failed' }
$installed=(Resolve-Path -LiteralPath "$package\userdata\site-packages").Path
if ($installed -ne (Join-Path $stage 'SchemaIndex\userdata\site-packages')) { throw 'Unexpected build path' }
Move-Item -LiteralPath $installed -Destination "$stage\verified-site-packages"
$size=(Get-ChildItem $package -Recurse -File | Measure-Object Length -Sum).Sum
Write-Host ('Uncompressed {0:N1} MiB' -f ($size/1MB))
if ($size -gt 150MB) { Write-Warning 'Over the 150 MiB target' }
# Never publish a partial archive or mistake a previous release for this build.
$zip=Join-Path $out 'SchemaIndex-portable-win64.zip'
$backup=Join-Path $stage 'previous.zip'
$verified=$null
for ($attempt=0; $attempt -le 5; $attempt++) {
    $tempZip=Join-Path $stage "package-$attempt.zip"
    try {
        if (!$verified) {
            [IO.Compression.ZipFile]::CreateFromDirectory($package,$tempZip,[IO.Compression.CompressionLevel]::Optimal,$true)
            $archive=[IO.Compression.ZipFile]::OpenRead($tempZip)
            try {
                $entries=$archive.Entries | Where-Object { $_.Length -gt 0 }
                if (($entries | Measure-Object -Property Length -Sum).Sum -ne $size) { throw 'Archive size check failed' }
                $paths=$entries | ForEach-Object { $_.FullName.Replace('\','/') }
                foreach ($required in @('node.exe','python/python.exe','web/index.html','web/vendor/tf.es2017.min.js','launcher.mjs',$bat)) {
                    if ("SchemaIndex/$required" -notin $paths) { throw "Missing archive entry: $required" }
                }
            } finally { $archive.Dispose() }
            $verified=$tempZip
        }
        if ([IO.File]::Exists($zip)) { [IO.File]::Move($zip,$backup) }
        try { [IO.File]::Move($verified,$zip) }
        catch {
            if ([IO.File]::Exists($backup)) { [IO.File]::Move($backup,$zip) }
            throw
        }
        break
    } catch {
        $cause=$_.Exception.GetBaseException()
        if ($attempt -ge 5 -or ($cause -isnot [IO.IOException] -and $cause -isnot [UnauthorizedAccessException])) { throw }
        Write-Warning ("Archive I/O failed. Retry {0}/5: {1}" -f ($attempt+1),$cause.Message)
        Start-Sleep -Seconds ($attempt+1)
    }
}
$result=Get-Item -LiteralPath $zip
if (!$result.Length) { throw 'No ZIP generated' }
$resolved=(Resolve-Path -LiteralPath $stage).Path
if ((Split-Path -Parent $resolved) -ne (Resolve-Path -LiteralPath $out).Path -or
    (Split-Path -Leaf $resolved) -notmatch '^[a-f0-9]{32}$' -or $resolved -ne $stage) {
    throw 'Unexpected staging directory'
}
for ($attempt=0; $attempt -le 5; $attempt++) {
    try {
        if (Test-Path -LiteralPath $resolved) {
            Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction Stop
        }
        break
    } catch {
        if ($attempt -ge 5) { throw }
        Write-Warning ("Stage cleanup failed. Retry {0}/5: {1}" -f ($attempt+1),$_.Exception.Message)
        Start-Sleep -Seconds ($attempt+1)
    }
}
Write-Host ('ZIP: {0} ({1:N2} MiB, {2} bytes)' -f $result.FullName,($result.Length/1MB),$result.Length)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$HOME\Android\sdk" }
$bin = "$sdk\build-tools\35.0.0"
$platform = "$sdk\platforms\android-35\android.jar"
function Invoke-BuildStep($tool) {
    & $tool @args
    if ($LASTEXITCODE -ne 0) { throw "$tool failed ($LASTEXITCODE)" }
}
$meta = Get-Content -Raw -Encoding UTF8 -LiteralPath "dist/assets/_host.json" | ConvertFrom-Json
$work = "android/build"
$version = $meta.version
$label = [string]::Concat([char]0x4e09,[char]0x56fd,[char]0x5c0f,[char]0x519b,[char]0x56e2)
$target = "release/$label-v$version.apk"
New-Item -ItemType Directory -Force "$work/classes","$work/dex",release | Out-Null
Invoke-BuildStep javac -encoding UTF-8 --release 8 -classpath $platform -d "$work/classes" android/GameActivity.java android/GameUpdates.java android/UpdateProvider.java
Invoke-BuildStep jar cf "$work/game.jar" -C "$work/classes" .
Invoke-BuildStep "$bin\d8.bat" --lib $platform --min-api 26 --output "$work/dex" "$work/game.jar"
Invoke-BuildStep "$bin\aapt2.exe" compile --dir android/res -o "$work/res.zip"
Invoke-BuildStep "$bin\aapt2.exe" link -o "$work/game.apk" --version-code $meta.build --version-name $version --manifest android/AndroidManifest.xml -I $platform "$work/res.zip"
New-Item -ItemType Directory -Force "$work/web/assets" | Out-Null
Copy-Item -LiteralPath dist/index.html -Destination "$work/web/assets/index.html"
Invoke-BuildStep jar uf "$work/game.apk" -C "$work/dex" classes.dex -C "$work/web" assets -C dist assets
Invoke-BuildStep "$bin\zipalign.exe" -f 4 "$work/game.apk" "$work/aligned.apk"
$key = "$HOME\.android\debug.keystore"
if (!(Test-Path -LiteralPath $key)) {
    $key = "$work/debug.keystore"
    if (!(Test-Path -LiteralPath $key)) {
        throw "Existing Android signing key required. Restore it before packaging."
    }
}
$apk = "$work/signed.apk"
Invoke-BuildStep "$bin\apksigner.bat" sign --ks $key --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --v4-signing-enabled false --out $apk "$work/aligned.apk"
Invoke-BuildStep "$bin\apksigner.bat" verify --verbose $apk
Invoke-BuildStep "$bin\zipalign.exe" -c 4 $apk

# Check every URL against the same path mapping used by GameActivity.
function Get-ResourceDigest([System.IO.Stream]$stream) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { [System.BitConverter]::ToString($sha.ComputeHash($stream)) }
    finally { $sha.Dispose(); $stream.Dispose() }
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dist = (Resolve-Path -LiteralPath dist).Path
$bundle = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $apk).Path)
try {
    $webFiles = @(Get-ChildItem -LiteralPath $dist -File -Recurse)
    foreach ($file in $webFiles) {
        $relative = $file.FullName.Substring($dist.Length + 1).Replace('\', '/')
        $entryName = if ($relative.StartsWith('assets/')) { $relative } else { 'assets/' + $relative }
        $entry = $bundle.GetEntry($entryName)
        if (!$entry) { throw "Missing web resource: $relative" }
        $actual = Get-ResourceDigest ($entry.Open())
        $expected = Get-ResourceDigest ($file.OpenRead())
        if ($actual -ne $expected) {
            throw "Resource mismatch: $relative"
        }
    }
    Write-Host "Verified $($webFiles.Count) files against dist."
} finally { $bundle.Dispose() }
$previous = "release/$label-v1.2.0.apk"
if (Test-Path -LiteralPath $previous) {
    function Get-ApkCertificate($file) {
        $line = & "$bin\apksigner.bat" verify --print-certs $file | Select-String "certificate SHA-256 digest:"
        if ($LASTEXITCODE -ne 0 -or !$line) { throw "Cannot verify signing certificate" }
        $line.Line
    }
    if ((Get-ApkCertificate $apk) -ne (Get-ApkCertificate $previous)) { throw "Signing certificate differs from v1.2.0" }
}
Copy-Item -LiteralPath $apk -Destination $target -Force
Copy-Item -LiteralPath $apk -Destination 'release/Sanguo.apk' -Force
Get-Item -LiteralPath 'release/Sanguo.apk' | Select-Object FullName,Length


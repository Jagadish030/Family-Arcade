# Builds the Family Arcade Google TV app (APK) without Gradle, using the tools in D:\DevTools.
#   .\build.ps1                                          # the TV learns the website address from the first phone that joins
#   .\build.ps1 -Site "https://your-site.netlify.app"    # or bake it in, so the QR code works from the very first start
#   .\build.ps1 -Site "https://a.netlify.app","https://you.github.io/family-arcade/" -VersionCode 2 -VersionName "1.1"
# Output: ..\dist\FamilyArcade-TV.apk
param(
  [string[]]$Site = @(),
  [int]$VersionCode = 1,
  [string]$VersionName = "1.0"
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Split-Path -Parent $here
$tools = 'D:\DevTools'
$jdk = "$tools\jdk17"
$bt = "$tools\android-sdk\build-tools\34.0.0"
$jar = "$tools\android-sdk\platforms\android-34\android.jar"
$env:JAVA_HOME = $jdk
$env:Path = "$jdk\bin;$bt;$env:Path"
$env:ANDROID_USER_HOME = "$tools\.android"   # keep Android's settings folder on D:
foreach ($p in @($jdk, $bt, $jar)) { if (-not (Test-Path $p)) { throw "Missing $p - the build tools must be in D:\DevTools" } }

$build = "$here\build"
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force "$build\assets\web", "$build\obj", "$build\dex" | Out-Null

# 1. the TV half of the games (the phone pages are not needed on the TV)
$web = "$root\web"
$dst = "$build\assets\web"
foreach ($f in @('tv.html', 'manifest.webmanifest')) { Copy-Item "$web\$f" "$dst\$f" }
foreach ($d in @('fonts', 'icons', 'env', 'models')) { Copy-Item -Recurse "$web\$d" "$dst\$d" }
Copy-Item "$web\CREDITS.txt" "$dst\CREDITS.txt"
New-Item -ItemType Directory -Force "$dst\css", "$dst\js\core", "$dst\js\tv", "$dst\js\games", "$dst\vendor", "$dst\vendor\three-addons" | Out-Null
Copy-Item "$web\vendor\three-addons\*.js" "$dst\vendor\three-addons\"
Copy-Item "$web\css\base.css", "$web\css\tv.css", "$web\css\moves.css" "$dst\css\"
Copy-Item "$web\js\core\*.js" "$dst\js\core\"
Copy-Item "$web\js\tv\*.js" "$dst\js\tv\"
Copy-Item "$web\js\games\*.js" "$dst\js\games\"
Copy-Item -Recurse "$web\js\games\classic" "$dst\js\games\classic"
Copy-Item "$web\vendor\peerjs.min.js", "$web\vendor\qrcode.min.js", "$web\vendor\three.module.min.js", "$web\vendor\three.LICENSE.txt" "$dst\vendor\"
$list = @($Site | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() -replace '["\\]', '' } | Where-Object { $_ })
$arr = ($list | ForEach-Object { '"' + $_ + '"' }) -join ','
$first = if ($list.Count) { $list[0] } else { '' }
Set-Content -Encoding utf8 "$dst\config.js" "/* Written by build.ps1 for the TV app: the game website the phones open (used for the QR code). */`nwindow.FA_CONFIG={site:`"$first`",sites:[$arr]};"

# 2. resources + manifest
& "$bt\aapt2.exe" compile --dir "$here\res" -o "$build\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 compile failed' }
& "$bt\aapt2.exe" link -o "$build\base.apk" -I $jar --manifest "$here\AndroidManifest.xml" `
  --min-sdk-version 24 --target-sdk-version 34 --version-code $VersionCode --version-name $VersionName "$build\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 link failed' }

# 3. Java -> dex
$srcs = Get-ChildItem -Recurse "$here\src" -Filter *.java | ForEach-Object { $_.FullName }
& "$jdk\bin\javac.exe" --release 8 -nowarn -encoding UTF-8 -classpath $jar -d "$build\obj" $srcs
if ($LASTEXITCODE) { throw 'javac failed' }
$classes = Get-ChildItem -Recurse "$build\obj" -Filter *.class | ForEach-Object { $_.FullName }
& "$bt\d8.bat" --release --min-api 24 --lib $jar --output "$build\dex" $classes
if ($LASTEXITCODE) { throw 'd8 failed' }

# 4. add classes.dex and the game files to the package
#    (added here rather than by aapt2 so the paths inside the APK use "/" - Android cannot read "assets/web\tv.html")
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$build\base.apk", 'Update')
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$build\dex\classes.dex", 'classes.dex') | Out-Null
$base = (Resolve-Path "$build\assets").Path.TrimEnd('\') + '\'
Get-ChildItem -Recurse -File "$build\assets" | ForEach-Object {
  $name = 'assets/' + $_.FullName.Substring($base.Length).Replace('\', '/')
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name) | Out-Null }
$zip.Dispose()

# 5. sign with the app's own key (made once, kept in .\keystore - keep it safe: updates must use the same key)
$ks = "$here\keystore"
New-Item -ItemType Directory -Force $ks | Out-Null
if (-not (Test-Path "$ks\familyarcade-release.jks")) {
  $bytes = New-Object byte[] 18; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $pw = [Convert]::ToBase64String($bytes) -replace '[+/=]', 'x'
  & "$jdk\bin\keytool.exe" -genkeypair -keystore "$ks\familyarcade-release.jks" -storepass $pw -keypass $pw -alias familyarcade `
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Family Arcade, O=Home, C=IN"
  if ($LASTEXITCODE) { throw 'keytool failed' }
  Set-Content -Encoding ascii "$ks\keystore.properties" "storePassword=$pw`nkeyAlias=familyarcade"
}
$pw = ((Get-Content "$ks\keystore.properties" | Where-Object { $_ -like 'storePassword=*' }) -split '=', 2)[1]
& "$bt\zipalign.exe" -p -f 4 "$build\base.apk" "$build\aligned.apk"
if ($LASTEXITCODE) { throw 'zipalign failed' }
New-Item -ItemType Directory -Force "$root\dist" | Out-Null
$out = "$root\dist\FamilyArcade-TV.apk"
& "$bt\apksigner.bat" sign --ks "$ks\familyarcade-release.jks" --ks-pass "pass:$pw" --ks-key-alias familyarcade --out $out "$build\aligned.apk"
if ($LASTEXITCODE) { throw 'apksigner failed' }
Remove-Item -Recurse -Force $build
$mb = [math]::Round((Get-Item $out).Length / 1MB, 1)
Write-Output "Built $out ($mb MB)"

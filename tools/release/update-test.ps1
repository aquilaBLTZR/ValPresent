# The update as an installed copy does it: installs the last published version, runs the new installer over it, and looks at what a person would
# see. For the release workflows only (it installs the app): powershell tools/release/update-test.ps1 -Old <url> -New <installer> -Name "vPresenter 3.0" -Data vpresenter -Version 3.0.0
param([string]$Old, [string]$New, [string]$Name, [string]$Data, [string]$Version)
$ErrorActionPreference = "Stop"
if (-not $env:GITHUB_ACTIONS) { throw "This installs the app: only on GitHub's build computer." }
function Get-Installed { @(Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*", "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like "vPresenter*" }) }
function Assert-That($ok, $what) { if (-not $ok) { throw "Update test: $what" }; Write-Host "ok  $what" }
Invoke-WebRequest $Old -OutFile old-setup.exe
Start-Process ./old-setup.exe -ArgumentList "/S" -Wait
$a = Get-Installed; Assert-That ($a.Count -eq 1) "the old version is installed: $($a.DisplayName)"
$dir = Split-Path ($a[0].DisplayIcon -replace ',\d+$', '') # named after the version that was installed first; an update stays in it
$oldExe = @(Get-ChildItem $dir -Filter "vPresenter*.exe")[0]; Assert-That $oldExe "its program: $($oldExe.Name)"
New-Item -ItemType Directory -Force "$env:APPDATA\$Data\Local Storage" | Out-Null; "songs" | Out-File "$env:APPDATA\$Data\Local Storage\keep.txt"
Start-Process (Resolve-Path $New).Path -ArgumentList "--updated", "/S" -Wait
$b = Get-Installed; Assert-That ($b.Count -eq 1 -and $b[0].DisplayVersion -eq $Version) "one vPresenter is installed, version $($b.DisplayVersion)"
Assert-That (Test-Path "$dir\$Name.exe") "$Name.exe is there"
Assert-That ($oldExe.Name -eq "$Name.exe" -or -not (Test-Path $oldExe.FullName)) "the old program is gone"
Assert-That (Test-Path "$env:APPDATA\$Data\Local Storage\keep.txt") "the library was not touched"
$links = @(Get-ChildItem ([Environment]::GetFolderPath("Desktop")), ([Environment]::GetFolderPath("Programs")) -Recurse -Filter "vPresenter*.lnk"); $sh = New-Object -ComObject WScript.Shell
Assert-That ($links.Count -eq 2) "shortcuts: $($links.FullName -join ', ')"
foreach ($l in $links) { Assert-That ((Test-Path $sh.CreateShortcut($l.FullName).TargetPath) -and $l.BaseName -eq $Name) "$($l.Name) opens $($sh.CreateShortcut($l.FullName).TargetPath)" }
$p = Start-Process "$dir\$Name.exe" -ArgumentList "--remote-debugging-port=9377", "--vp-splash-ms=0" -PassThru; $title = ""
for ($i = 0; $i -lt 60 -and $title -notlike "$Name*"; $i++) { Start-Sleep 1; try { $title = @((Invoke-RestMethod http://127.0.0.1:9377/json) | Where-Object { $_.url -like "*index.html*" })[0].title } catch {} }
Assert-That ($title -like "$Name*") "it opens: $title"
Stop-Process -Id $p.Id -Force

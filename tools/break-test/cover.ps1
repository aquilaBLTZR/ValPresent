# Test helper for check G8 (batchG.mjs): puts an output window underneath the main window so it is completely
# covered, as when an operator's window covers a captured Chroma Output, and puts it back afterwards.
# Nothing is activated, so keyboard focus stays where it is.
# Also used by check O7 (batchO.mjs): -Mode close sends the main window a normal close request, as its X button does.
#   cover.ps1 -Title "vPresenter Project Output" -Mode cover            -> prints the window's original "L,T,W,H"
#   cover.ps1 -Title "vPresenter Project Output" -Mode restore -Rect "L,T,W,H"
#   cover.ps1 -Title main -Mode close -ProcessId 1234      -> closes that VPresenter's main window (WM_CLOSE)
param([Parameter(Mandatory)][string]$Title, [ValidateSet('cover', 'restore', 'close')][string]$Mode = 'cover', [string]$Rect, [int]$ProcessId = 0)

Add-Type -Namespace BT -Name Win -MemberDefinition @'
public delegate bool EnumProc(System.IntPtr h, System.IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, System.IntPtr l);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(System.IntPtr h);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint p);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(System.IntPtr h, System.Text.StringBuilder s, int n);
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
[DllImport("user32.dll")] public static extern bool GetWindowRect(System.IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool PostMessage(System.IntPtr h, uint m, System.IntPtr w, System.IntPtr l);
[DllImport("user32.dll")] public static extern bool SetWindowPos(System.IntPtr h, System.IntPtr after, int x, int y, int w, int ht, uint flags);
'@

$electron = if ($ProcessId) { @($ProcessId) } else { @(Get-Process electron -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id) }
$global:found = @{}
[BT.Win]::EnumWindows({ param($h, $l)
  $p = 0; [void][BT.Win]::GetWindowThreadProcessId($h, [ref]$p)
  if ($electron -contains [int]$p -and [BT.Win]::IsWindowVisible($h)) {
    $sb = New-Object System.Text.StringBuilder 256; [void][BT.Win]::GetWindowText($h, $sb, 256)
    $name = $sb.ToString()
    if ($name -and -not $global:found.ContainsKey($name)) { $global:found[$name] = $h }
  }
  $true }, [IntPtr]::Zero) | Out-Null

$main = ($global:found.Keys | Where-Object { $_ -match '^VPresenter (Pro )?\d' } | Select-Object -First 1)
if ($Mode -eq 'close') {
  if (-not $main) { Write-Error 'Main window not found'; exit 1 }
  [void][BT.Win]::PostMessage($global:found[$main], 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)  # WM_CLOSE
  'closed'; exit 0
}
$target = $global:found[$Title]
if (-not $target) { Write-Error "No window titled '$Title'"; exit 1 }
$SWP_NOACTIVATE = 0x0010
$r = New-Object BT.Win+RECT; [void][BT.Win]::GetWindowRect($target, [ref]$r)
$w = $r.R - $r.L; $h = $r.B - $r.T

if ($Mode -eq 'cover') {
  if (-not $main) { Write-Error 'Main window not found'; exit 1 }
  $m = New-Object BT.Win+RECT; [void][BT.Win]::GetWindowRect($global:found[$main], [ref]$m)
  if ($w + 80 -gt $m.R - $m.L -or $h + 120 -gt $m.B - $m.T) { Write-Error 'Main window too small to cover the output'; exit 1 }
  # HWND_BOTTOM = 1: below every other window, placed inside the main window's area.
  [void][BT.Win]::SetWindowPos($target, [IntPtr]1, $m.L + 40, $m.T + 100, $w, $h, $SWP_NOACTIVATE)
  "{0},{1},{2},{3}" -f $r.L, $r.T, $w, $h
} else {
  $v = $Rect.Split(',') | ForEach-Object { [int]$_ }
  # HWND_TOP = 0: back on top, still without activating it.
  [void][BT.Win]::SetWindowPos($target, [IntPtr]0, $v[0], $v[1], $v[2], $v[3], $SWP_NOACTIVATE)
}

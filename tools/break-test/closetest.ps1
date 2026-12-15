param([string]$Choice = 'Keep vPresenter open')
# Sends WM_CLOSE (same as clicking X) to the VPresenter main window, then answers the warning.
Add-Type @"
using System;using System.Runtime.InteropServices;
public class WMX{[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);}
"@
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms
$root = [System.Windows.Automation.AutomationElement]::RootElement
function Get-AppWindows { $ids = @(Get-Process electron -ErrorAction SilentlyContinue).Id; $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition) | Where-Object { $ids -contains $_.Current.ProcessId } }
function Find-Dialog {
  foreach ($w in Get-AppWindows) {
    if ($w.Current.ClassName -eq '#32770') { return $w }
    $d = $w.FindFirst([System.Windows.Automation.TreeScope]::Children, (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ClassNameProperty, '#32770')))
    if ($d) { return $d }
  }
  return $null
}
$mainEl = Get-AppWindows | Where-Object { $_.Current.Name -match '^vPresenter \d' } | Select-Object -First 1
if (-not $mainEl) { "main window not found"; return }
"windows before: " + ((Get-AppWindows | ForEach-Object { $_.Current.Name }) -join ' | ')
[void][WMX]::PostMessage([IntPtr]$mainEl.Current.NativeWindowHandle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)
$dlg = $null
for ($i = 0; $i -lt 20 -and -not $dlg; $i++) { Start-Sleep -Milliseconds 250; $dlg = Find-Dialog }
if (-not $dlg) { "NO DIALOG"; Start-Sleep 2; "electron processes: " + @(Get-Process electron -ErrorAction SilentlyContinue).Count; return }
"dialog: " + $dlg.Current.Name
$btn = $dlg.FindFirst([System.Windows.Automation.TreeScope]::Descendants, (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty, $Choice)))
$btn.SetFocus(); Start-Sleep -Milliseconds 300
[System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
Start-Sleep 3
"after '$Choice': electron processes " + @(Get-Process electron -ErrorAction SilentlyContinue).Count + "; windows: " + ((Get-AppWindows | ForEach-Object { $_.Current.Name }) -join ' | ')

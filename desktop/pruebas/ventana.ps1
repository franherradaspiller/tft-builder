param($que, $a, $b)
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public class V {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
}
'@
if ($que -eq 'activa') { $h = [V]::GetForegroundWindow(); $s = [Text.StringBuilder]::new(200); [void][V]::GetWindowText($h, $s, 200); "$h $s" }
if ($que -eq 'clic') { [void][V]::SetCursorPos([int]$a, [int]$b); Start-Sleep -Milliseconds 100; [V]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [V]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero) }
if ($que -eq 'teclas') { Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.SendKeys]::SendWait($a) }
if ($que -eq 'juego') { $w = New-Object -ComObject WScript.Shell; [void]$w.AppActivate($(if ($a) { [int]$a } else { 'JuegoDePrueba' })) }

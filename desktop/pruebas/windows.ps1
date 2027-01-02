# Prueba en Windows: instala la app, la abre, cierra la ventana y simula que se abre y se cierra TFT.
$ErrorActionPreference = 'Stop'
Add-Type @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public class Ventanas {
  delegate bool F(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(F f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static List<string> Ver(int[] pids, bool cerrarBuilder) {
    var r = new List<string>(); var set = new HashSet<int>(pids);
    EnumWindows((h, p) => { uint pid; GetWindowThreadProcessId(h, out pid);
      if (set.Contains((int)pid) && IsWindowVisible(h)) { var s = new StringBuilder(200); GetWindowText(h, s, 200); var t = s.ToString();
        if (t.StartsWith("TFT Builder")) { bool ov = t.Contains("Overlay"); bool top = (GetWindowLong(h, -20) & 8) != 0;
          r.Add((ov ? "overlay" : "builder") + (top ? "+encima" : "")); if (cerrarBuilder && !ov) PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); } }
      return true; }, IntPtr.Zero);
    r.Sort(); return r;
  }
}
'@
function Ver([bool]$cerrar = $false) { $p = @(Get-Process 'TFT Builder' -ErrorAction SilentlyContinue | ForEach-Object Id); if (!$p) { return 'sin proceso' }; $v = [Ventanas]::Ver([int[]]$p, $cerrar); if ($v.Count) { $v -join ' ' } else { 'nada visible' } }
function Espero($que, $texto) { for ($i = 0; $i -lt 30; $i++) { $v = Ver; if ($v -eq $que) { Write-Host "OK  $texto ($v)"; return }; Start-Sleep 1 }; throw "FALLA $texto`: esperaba '$que' y hay '$v'" }

Start-Process "$PSScriptRoot\..\dist\TFT-Builder-Setup.exe" '/S' -Wait
$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter 'TFT Builder.exe' | Select-Object -First 1 -ExpandProperty FullName
if (!$exe) { throw 'FALLA no se instaló' }
Write-Host "OK  instalada en $exe"
# Menú Inicio: el acceso directo está, abre la app y lleva la identidad con la que la encuentra el buscador de Windows
$acceso = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\TFT Builder.lnk"
function Acceso($texto) {
  if (!(Test-Path $acceso)) { throw "FALLA $texto`: no está el acceso directo" }
  $a = (New-Object -ComObject WScript.Shell).CreateShortcut($acceso).TargetPath
  $id = (New-Object -ComObject Shell.Application).Namespace((Split-Path $acceso)).ParseName('TFT Builder.lnk').ExtendedProperty('System.AppUserModel.ID')
  if ($a -ne $exe -or $id -ne 'io.github.franherradaspiller.tftbuilder') { throw "FALLA $texto`: apunta a '$a' con identidad '$id'" }
  Write-Host "OK  $texto"
}
Acceso 'queda en el menú Inicio'
Get-Process 'TFT Builder' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 2
Start-Process $exe
Start-Sleep 8
Espero 'builder' 'abre el builder, sin el overlay'
Copy-Item "$env:WINDIR\System32\PING.EXE" "$env:TEMP\TFTClient.exe"
$tft = Start-Process "$env:TEMP\TFTClient.exe" '-n 300 127.0.0.1' -PassThru -WindowStyle Hidden
Espero 'builder overlay+encima' 'al abrirse TFT aparece el overlay encima de todo'
[void](Ver $true)
Espero 'overlay+encima' 'al cerrar la ventana sigue en segundo plano'
$tft | Stop-Process -Force
Espero 'nada visible' 'al cerrarse TFT el overlay se va'
Get-Process 'TFT Builder' | Stop-Process -Force
Start-Sleep 2
$datos = "$env:APPDATA\TFT Builder"
if (!(Test-Path "$datos\comps19.js")) { throw 'FALLA no bajó las comps del día' }
Write-Host 'OK  bajó las comps del día'
Set-Content "$datos\ajustes.json" '{"abrirConTft":true}'
Remove-Item $acceso
Start-Process $exe '--hidden'
Start-Sleep 8
Espero 'nada visible' 'con "Open only with TFT" arranca oculta'
Acceso 'si falta el acceso del menú Inicio, la app lo recupera'
$run = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if (!($run.PSObject.Properties.Value -match 'TFT Builder.exe.*--hidden')) { throw 'FALLA no quedó para arrancar con Windows' }
Write-Host 'OK  queda para arrancar con Windows'
$tft = Start-Process "$env:TEMP\TFTClient.exe" '-n 300 127.0.0.1' -PassThru -WindowStyle Hidden
Espero 'overlay+encima' 'al abrirse TFT aparece el overlay'
$tft | Stop-Process -Force
Espero 'nada visible' 'al cerrarse TFT se esconde'
Get-Process 'TFT Builder' | Stop-Process -Force
Start-Sleep 2
# Buscador: una ventana cualquiera hace de juego
Set-Content "$datos\ajustes.json" '{}'
Set-Content "$env:TEMP\juego.ps1" 'Add-Type -AssemblyName System.Windows.Forms; $f = New-Object Windows.Forms.Form; $f.Text = "JuegoDePrueba"; $f.WindowState = "Maximized"; [void]$f.ShowDialog()'
$juego = Start-Process pwsh "-NoProfile -WindowStyle Hidden -File $env:TEMP\juego.ps1" -PassThru
$tft = Start-Process "$env:TEMP\TFTClient.exe" '-n 300 127.0.0.1' -PassThru -WindowStyle Hidden
Start-Process $exe '--hidden --remote-debugging-port=9333'
Espero 'overlay+encima' 'overlay listo para probar el buscador'
node "$PSScriptRoot\buscador.js"
if ($LASTEXITCODE) { throw 'FALLA el buscador' }
Espero 'overlay+encima overlay+encima overlay+encima' 'con la partida iniciada se ven las tres ventanas'
$tft, $juego | Stop-Process -Force
Get-Process 'TFT Builder' | Stop-Process -Force

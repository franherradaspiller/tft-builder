// Dice qué programa tiene la ventana al frente: escribe su nombre (por ejemplo «TFTClient-Win64-Shipping») cada vez que cambia.
// La app lo usa para mostrar el overlay solo sobre TFT. Le pregunta a Windows; no abre el juego ni lee nada de él.
// Se compila con el csc.exe que trae Windows (armar-ayudante.js). Termina solo cuando se cierra la app.
using System; using System.Diagnostics; using System.Runtime.InteropServices; using System.Threading;
static class Adelante {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  static void Main() {
    var t = new Thread(() => { try { while (Console.In.Read() >= 0) { } } catch { } Environment.Exit(0); });
    t.IsBackground = true; t.Start();
    uint last = 0;
    while (true) {
      uint pid = 0; IntPtr h = GetForegroundWindow();
      if (h != IntPtr.Zero) GetWindowThreadProcessId(h, out pid);
      if (pid != 0 && pid != last) { // en el cambio de ventana hay un instante sin ninguna: se espera a la que sigue
        string name; try { using (var p = Process.GetProcessById((int)pid)) name = p.ProcessName; } catch { name = "?"; }
        last = pid; Console.Out.WriteLine(name); Console.Out.Flush();
      }
      Thread.Sleep(120);
    }
  }
}

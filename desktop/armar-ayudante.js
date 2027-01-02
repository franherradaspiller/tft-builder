// Compila adelante.exe con el compilador de C# que ya viene en Windows. Se corre antes de armar o abrir la app.
const { execFileSync } = require('child_process'), path = require('path');
if (process.platform !== 'win32') { console.log('adelante.exe: solo se arma en Windows'); process.exit(0); }
const csc = path.join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
execFileSync(csc, ['/nologo', '/optimize', '/target:winexe', '/out:' + path.join(__dirname, 'adelante.exe'), path.join(__dirname, 'adelante.cs')], { stdio: 'inherit' });
console.log('adelante.exe listo');

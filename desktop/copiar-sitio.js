// Copia el sitio (la carpeta de arriba) a desktop/sitio, que es lo que va adentro de la app.
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, '..'), to = path.join(__dirname, 'sitio');
fs.rmSync(to, { recursive: true, force: true });
for (const f of ['index.html', 'overlay.html', 'manifest.webmanifest', 'css', 'js', 'data', 'img', 'icons'])
  fs.cpSync(path.join(from, f), path.join(to, f), { recursive: true });

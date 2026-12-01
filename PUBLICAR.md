# Publicar en GitHub Pages

1. **Contenido en la raíz del repo**: `package.json`, `src/`, `public/`, `.github/` deben quedar en la raíz (no dentro de otra carpeta). El workflow igual detecta una subcarpeta.
2. **Subir con Git, no con "Upload files" del navegador**: la web de GitHub no sube carpetas ocultas (`.github/`) y rechaza archivos > 25 MB (`public/Fotos/Parapente/Parapente.mp4` pesa 39 MB).
   ```bash
   git init && git add . && git commit -m "DTI Manaure"
   git branch -M main
   git remote add origin https://github.com/<usuario>/<repo>.git
   git push -u origin main
   ```
3. **Settings → Pages → Build and deployment → Source: `GitHub Actions`** (no "Deploy from a branch").
4. **Actions**: el workflow "Deploy a GitHub Pages" debe quedar en verde. Si no corre solo: Actions → workflow → *Run workflow*.
5. URL: `https://<usuario>.github.io/<repo>/`.

La hoja de Google debe estar compartida como *Cualquier persona con el enlace: Lector*; si no, la web usa el respaldo local.

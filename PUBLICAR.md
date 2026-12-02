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

## Carpeta de fotos

Ubicación correcta: **`public/Fotos/`** (con F mayúscula), con sus subcarpetas tal cual:

```
public/Fotos/
├─ Aves/  Casa la virgen/  Los Nogales/  Parapente/  PuntosNFC/
├─ Periplo/          (NocheEstrellada1-3.jpeg, Periplo1-11)
├─ QueHacerManaure/  (Plaza, PlazaManaure, LaDanta, ...)
└─ Los pinos.jpg  Plaza4.jpg  SIT2.png  images.jpg
```

Si la carpeta quedó en la raíz del repo (`Fotos/`), el build también la detecta y la copia a `dist/Fotos`. En el log de Actions aparece `[fotos] usando ...`; si dice `SIN carpeta de fotos`, no se subió.

La hoja de Google debe estar compartida como *Cualquier persona con el enlace: Lector*; si no, la web usa el respaldo local.

## Contenido editable desde la hoja (opcional)

Además de `Oferentes` y `ProductosOfrecidos`, puedes crear una pestaña **`Catalogo`** con columnas:
`Seccion · Titulo · Categoria · Etiqueta · Descripcion · Ubicacion · Carpeta · Fotos · Audio · Video · Estado · Orden`

`Seccion` admite: AtractivosTuristicos, Aves, OfertaAlojamientos, ServiciosDeportivos, LugaresRealismoMagico, HeroManaure.
Si una sección tiene filas ahí, la hoja manda en esa sección (altas, ediciones y bajas se ven en ≤ 1 min); si no, se usa `src/data/` como respaldo.

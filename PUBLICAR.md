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

`Seccion` admite: AtractivosTuristicos, Aves, ServiciosDeportivos, LugaresRealismoMagico, HeroManaure.
Si una sección tiene filas ahí, la hoja manda en esa sección (altas, ediciones y bajas se ven en ≤ 1 min); si no, se usa `src/data/` como respaldo.

## Pestaña "Aves" (gid 1114895098)

Encabezados libres: se reconocen por su contenido y **todas** las columnas con dato aparecen en la ficha del ave, con el nombre exacto de la columna.

| Grupo en la ficha | Columnas reconocidas (ejemplos) |
|---|---|
| Cabecera | Nombre común (obligatoria), Nombre científico, Nombre en inglés, Otros nombres |
| Dónde y cuándo verla | Dónde verla / Lugar / Sitio, Hábitat, Altitud (o Altitud mínima + máxima), Piso térmico, Temporada / Mejor hora, Latitud + Longitud |
| Biología e identificación | Tamaño, Descripción del canto, Alimentación, Comportamiento, Reproducción |
| Conservación | Estado de conservación (UICN), Endémica, Estatus (residente/migratoria), CITES, Amenazas |
| Taxonomía | Orden, Familia, Género |
| Notas para el observador | Observaciones, Dato curioso |
| Otros datos | Cualquier otra columna no reconocida |
| Fuente | Fuente, Créditos, Autor, Fotógrafo |

Medios y enlaces:
- **Foto**: nombre del archivo en `public/Fotos/Aves/`, enlace de Drive o URL `https://`. Varias separadas por `|`.
  Columna `imagen_url` (o Foto / Imagen): su primera foto es la que aparece en la miniatura redonda del mapa 3D. Si el servidor de la imagen
  no permite CORS (requisito de WebGL), la foto se muestra igual como capa HTML sobre la burbuja. Respaldo: foto de la especie en
  `public/Fotos/Aves/` con el mismo nombre común. Una fórmula `=IMAGE()` no sirve: la hoja exporta la celda vacía; escribir la URL en texto.
- **Canto**: archivo local (`.mp3`, `.wav`, `.ogg`, `.m4a`), URL directa, enlace de Drive, página de **xeno-canto** (`https://xeno-canto.org/123456`) o asset de **Macaulay Library**. Si no hay audio, la ficha lo indica.
- **Video**: archivo local (`Carpeta/archivo.mp4`), `.mp4`/`.webm` directo, **YouTube**, **Vimeo** o **Google Drive**. Se reproduce dentro de la ficha (YouTube sin cookies) solo al pulsar ▶; otros sitios se abren en pestaña nueva.
- **Páginas oficiales**: cualquier columna de enlace (Página eBird, Más información, Web…) o URL dentro de otra celda. Se abren con `target="_blank" rel="noopener noreferrer"`. Con nombre científico se añaden referencias de búsqueda (xeno-canto, iNaturalist, GBIF, Lista Roja UICN) que no estén ya en la hoja.
- `Estado` = Inactivo / No / Oculto retira la especie de la web. `Orden` numérico = posición; texto = orden taxonómico.

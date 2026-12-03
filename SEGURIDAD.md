# Auditoría de seguridad — DTI Manaure

| Área | Estado |
|---|---|
| XSS | Sin `dangerouslySetInnerHTML`, `innerHTML` ni `eval`. Todo texto de la hoja se renderiza como texto (React escapa). `safeText` elimina caracteres de control y bidi (U+202E) y limita longitud. |
| URLs dinámicas | `src/lib/safe.js`: `safeHref` solo permite `https:`, `http:`, `mailto:`, `tel:` (bloquea `javascript:`, `data:`, `vbscript:`, credenciales embebidas). `safeMediaUrl` para img/video/audio; `cssUrl` para `background-image`. |
| `target="_blank"` | 100 % con `rel="noopener noreferrer"` (verificado en el DOM renderizado). |
| Secretos | No hay claves ni tokens. `.env` solo tiene datos públicos (ID de la hoja pública, WhatsApp institucional): todo `VITE_*` termina en el bundle, nunca pongas secretos ahí. `.gitignore` cubre `.env.local`, `*.pem`, `*.key`. |
| CSP | Meta `Content-Security-Policy` inyectada solo en el build (GitHub Pages no permite cabeceras). `script-src 'self'`, `connect-src` limitado a `docs.google.com`/`*.googleusercontent.com`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`, `frame-src` limitado a `www.youtube-nocookie.com`, `player.vimeo.com` y `drive.google.com` (videos de aves en `<iframe sandbox>` creados solo al pulsar ▶). Meta `referrer: strict-origin-when-cross-origin`. |
| Respuestas de la hoja | Timeout 8 s, límite 5 MB, validación de encabezados por pestaña, sin `eval` del JSON de Google (se usa CSV). |
| CI (deploy.yml) | Permisos mínimos (`contents: read`, `pages: write`, `id-token: write`), `persist-credentials: false`, `npm ci --ignore-scripts`, Node 22. |
| Dependencias | `npm audit`: 0 vulnerabilidades tras actualizar Vite 5 → 8 (había 1 alta y 1 moderada, solo del servidor de desarrollo). Desactualizadas sin riesgo conocido: React 18 (19 disponible), framer-motion 11 (14), lucide-react 0.456 (1.x): actualizar en una iteración aparte por cambios de API. |

Limitaciones: `frame-ancestors`, HSTS y `X-Content-Type-Options` requieren cabeceras HTTP que GitHub Pages no permite configurar; para tenerlas, publicar detrás de Cloudflare u otro proxy.

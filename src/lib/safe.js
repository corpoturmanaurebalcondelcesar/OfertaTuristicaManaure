// Saneamiento de datos externos (Google Sheets, caché local) antes de renderizar.
// React ya escapa texto; aquí se blindan URLs (href/src/CSS) y se limpian caracteres de control.

const SAFE_SCHEMES = /^(https?:|mailto:|tel:)$/i;
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g; // control + bidi/zero-width

/** Texto plano seguro: sin caracteres de control/bidi y con longitud acotada. */
export const safeText = (v, max = 4000) => String(v ?? '').replace(CTRL, '').slice(0, max);

/** href seguro: solo https://, http://, mailto: o tel:. Cualquier otro esquema (javascript:, data:, vbscript:, file:…) → ''. */
export function safeHref(u) {
  const s = String(u ?? '').replace(CTRL, '').trim();
  if (!s || s.length > 2048) return '';
  try {
    const x = new URL(s);
    if (!SAFE_SCHEMES.test(x.protocol)) return '';
    if (/^https?:$/i.test(x.protocol) && (!x.hostname || x.username || x.password)) return ''; // sin credenciales embebidas
    if (/^tel:$/i.test(x.protocol) && !/^tel:\+?[\d\s().-]{5,}$/i.test(s)) return '';
    return x.href;
  } catch { return ''; }
}

/** URL de medio (img/video/audio/CSS): rutas del propio sitio o https/http. Nunca data:, blob: externos ni javascript:. */
export function safeMediaUrl(u) {
  const s = String(u ?? '').replace(CTRL, '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s; // mismo origen (BASE_URL + Fotos/…)
  try { const x = new URL(s); return /^https?:$/i.test(x.protocol) && x.hostname ? x.href : ''; } catch { return ''; }
}

/** Valor para `background-image`: URL saneada y entrecomillada sin poder romper la declaración CSS. */
export const cssUrl = (u) => { const s = safeMediaUrl(u); return s ? `url("${s.replace(/["\\\n\r]/g, encodeURIComponent)}")` : 'none'; };

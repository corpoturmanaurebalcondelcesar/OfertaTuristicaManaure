import { findAudio, inferMedia, listFolder, resolveFile, resolveRefs } from './fotos';
import { fallbackFor } from './fallback';

/** Añade `files` (imágenes/videos), `cover` y `audio` a un item del catálogo (local o del Sheet). */
export function attachMedia(item) {
  const folder = item.folder ?? '';
  let files = resolveRefs(folder, item.media);
  if (!files.length && folder) files = listFolder(folder);
  if (!files.length && !item.media?.length && !folder) { const g = inferMedia(item.title); if (g) files = g.files; }
  let audio = item.audioSrc ? resolveFile(folder, item.audioSrc, { kind: 'audio' }) : null;
  const isBird = item.section === 'Aves' || /\baves?\b|avistamiento/i.test(`${item.category ?? ''}`);
  if (isBird && audio?.type !== 'audio') audio = findAudio({ ...item, shortDescription: [item.scientific, item.shortDescription].filter(Boolean).join(' '), folder: folder || 'Aves' }); // vínculo automático por nombre
  const video = item.videoSrc ? resolveFile(folder, item.videoSrc, { kind: 'video' }) : null;
  if (video && !files.some((f) => f.url === video.url)) files = [...files, video];
  if (!files.some((f) => f.type === 'image')) { const fb = fallbackFor(item); if (fb) files = files.length ? [...files, fb] : [fb]; } // cero tarjetas vacías
  const cover = files.find((f) => f.type === 'image' && !f.fallback) ?? files.find((f) => f.type === 'video') ?? files.find((f) => f.type === 'image') ?? null;
  return { ...item, files, cover, audio: audio?.type === 'audio' ? audio : null };
}
export const mediaCounts = (it) => ({ photos: it.files.filter((f) => f.type === 'image').length, videos: it.files.filter((f) => f.type === 'video').length });

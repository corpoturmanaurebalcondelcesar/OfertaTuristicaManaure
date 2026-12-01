import { inferMedia, listFolder, resolveFile, resolveRefs } from './fotos';

/** Añade `files` (imágenes/videos), `cover` y `audio` a un item del catálogo (local o del Sheet). */
export function attachMedia(item) {
  const folder = item.folder ?? '';
  let files = resolveRefs(folder, item.media);
  if (!files.length && folder) files = listFolder(folder);
  if (!files.length && !item.media?.length && !folder) { const g = inferMedia(item.title); if (g) files = g.files; }
  const audio = item.audioSrc ? resolveFile(folder, item.audioSrc, { kind: 'audio' }) : null;
  const video = item.videoSrc ? resolveFile(folder, item.videoSrc, { kind: 'video' }) : null;
  if (video && !files.some((f) => f.url === video.url)) files = [...files, video];
  const cover = files.find((f) => f.type === 'image') ?? files[0] ?? null;
  return { ...item, files, cover, audio: audio?.type === 'audio' ? audio : null };
}
export const mediaCounts = (it) => ({ photos: it.files.filter((f) => f.type === 'image').length, videos: it.files.filter((f) => f.type === 'video').length });

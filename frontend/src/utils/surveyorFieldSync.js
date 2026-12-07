/**
 * Client-side image compression for mobile camera uploads and offline-tolerant note retry queue.
 */

export async function compressImageFile(file, maxWidth = 1600, quality = 0.8) {
  if (!file || !file.type?.startsWith('image/')) return file;
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

const pendingNoteQueue = [];

export async function saveSurveyNoteWithRetry(addNoteFn, jobId, payload) {
  try {
    return await addNoteFn(jobId, payload);
  } catch (err) {
    if (!err?.response) {
      pendingNoteQueue.push({ jobId, payload, queuedAt: Date.now() });
      return { queuedOffline: true };
    }
    throw err;
  }
}

export async function flushPendingSurveyNotes(addNoteFn) {
  let flushed = 0;
  while (pendingNoteQueue.length > 0) {
    const item = pendingNoteQueue[0];
    try {
      await addNoteFn(item.jobId, item.payload);
      pendingNoteQueue.shift();
      flushed++;
    } catch {
      break;
    }
  }
  return flushed;
}

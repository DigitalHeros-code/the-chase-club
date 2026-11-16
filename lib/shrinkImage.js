// Browser-only: shrink a picked image (poster, QR code, payment screenshot)
// to a JPEG data URL small enough to upload quickly on mobile data and to
// fit the server's size cap. Photos straight off a phone are several MB.
export async function shrinkImage(file, { maxEdge = 1350, targetBytes = 450 * 1024 } = {}) {
  if (!file || !/^image\//.test(file.type || '')) {
    throw new Error('Pick an image file (JPG, PNG or WebP).');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('That file is not an image we can read.'));
      el.src = url;
    });
    let edge = maxEdge;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      for (const q of [0.86, 0.78, 0.7, 0.6]) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if ((dataUrl.length - 23) * 0.75 <= targetBytes) return dataUrl;
      }
      edge = Math.round(edge * 0.8);
    }
    throw new Error('Could not make that image small enough. Try a different one.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Photo: shrinks a pantry or fridge photo before it goes to Gemini.
// A smaller photo is faster to send and uses less of the free Gemini limit.
export const MAX_SIDE = 1024;

// Works out the new size so the longest side is at most MAX_SIDE. Never makes a photo bigger.
export function fitSize(width, height, maxSide = MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// Turns a picked photo into what Gemini needs: a JPEG as base64 text. Runs in the browser only.
export async function shrinkPhoto(file) {
  if (!file || !String(file.type).startsWith('image/')) return null;
  try {
    const image = await createImageBitmap(file);
    const { width, height } = fitSize(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(image, 0, 0, width, height);
    image.close();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    return { mimeType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  } catch {
    return null;
  }
}

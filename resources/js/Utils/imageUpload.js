import heic2any from 'heic2any';

const isHeicFile = (file) =>
    Boolean(file?.type?.match(/image\/(heic|heif)/i) || file?.name?.match(/\.(heic|heif)$/i));

const isImageFile = (file) =>
    Boolean(file?.type?.startsWith('image/') || file?.name?.match(/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i));

const toJpgFilename = (name = 'photo.jpg') => {
    const clean = String(name || 'photo.jpg').trim() || 'photo.jpg';
    return clean.replace(/\.[^/.]+$/, '') + '.jpg';
};

export const dataUrlToFile = (dataUrl, filename = 'photo.jpg') => {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) {
        return null;
    }
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime, lastModified: Date.now() });
};

const compressViaCanvas = (file, { maxDimension = 1280, quality = 0.8 } = {}) =>
    new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            try {
                let width = img.naturalWidth || img.width;
                let height = img.naturalHeight || img.height;

                if (width > height) {
                    if (width > maxDimension) {
                        height = Math.max(1, Math.round((height * maxDimension) / width));
                        width = maxDimension;
                    }
                } else if (height > maxDimension) {
                    width = Math.max(1, Math.round((width * maxDimension) / height));
                    height = maxDimension;
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    URL.revokeObjectURL(objectUrl);
                    resolve(file);
                    return;
                }

                // Isi dasar putih agar gambar transparan (PNG/WebP) tetap bersih saat dikonversi ke JPEG
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob(
                    (blob) => {
                        URL.revokeObjectURL(objectUrl);
                        if (!blob) {
                            resolve(file);
                            return;
                        }
                        resolve(
                            new File([blob], toJpgFilename(file.name), {
                                type: 'image/jpeg',
                                lastModified: Date.now(),
                            })
                        );
                    },
                    'image/jpeg',
                    quality
                );
            } catch {
                URL.revokeObjectURL(objectUrl);
                resolve(file);
            }
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(file);
        };

        img.src = objectUrl;
    });

/**
 * Mengompres file gambar di browser secara aman (konversi HEIC jika perlu, resize via canvas tanpa WebWorker).
 * File non-gambar (PDF, DOCX, XLSX, ZIP) dikembalikan apa adanya.
 */
export async function compressImageFile(file, options = {}) {
    if (!file || !isImageFile(file)) {
        return file;
    }

    const { maxDimension = 1280, quality = 0.8, skipBelowBytes = 350 * 1024 } = options;

    let workingFile = file;
    if (isHeicFile(file)) {
        try {
            const result = await heic2any({
                blob: file,
                toType: 'image/jpeg',
                quality,
            });
            const jpegBlob = Array.isArray(result) ? result[0] : result;
            workingFile = new File([jpegBlob], toJpgFilename(file.name), {
                type: 'image/jpeg',
                lastModified: Date.now(),
            });
        } catch {
            // Safari / iOS sometimes passes a HEIC blob that <img> can still decode natively
            workingFile = file;
        }
    }

    // Pertahankan SVG/GIF animasi apa adanya, dan langsung loloskan file kecil kecuali BMP/WebP/HEIC
    const isAnimatedOrVector = Boolean(workingFile.type?.match(/image\/(gif|svg\+xml)/i));
    const needsFormatNormalization = Boolean(
        workingFile.type?.match(/image\/(bmp|webp|heic|heif)/i) ||
        workingFile.name?.match(/\.(bmp|webp|heic|heif)$/i)
    );
    if (isAnimatedOrVector || (!needsFormatNormalization && workingFile.size <= skipBelowBytes)) {
        return workingFile;
    }

    const compressed = await compressViaCanvas(workingFile, { maxDimension, quality });
    if (compressed.size > workingFile.size && workingFile.size <= 2 * 1024 * 1024) {
        return workingFile;
    }
    return compressed;
}

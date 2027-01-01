import { tr } from '@/i18n/tr';

/** El backend admite PNG/JPG de hasta 150 KB: la imagen se reduce en el navegador antes de subirla. Devuelve base64. */
export async function shrinkImage(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file).catch(() => { throw new Error(tr('No se pudo leer la imagen.')); });
    for (const side of [640, 480, 320]) {
        const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff'; // JPEG no tiene transparencia
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
        if (data.length * 0.75 <= 150 * 1024) return data;
    }
    throw new Error(tr('La imagen es demasiado grande.'));
}

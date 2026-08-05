// Límite del lado del cliente para avisar ANTES de subir, con margen respecto
// al experimental.serverActions.bodySizeLimit ("10mb") configurado en
// next.config.ts, para dejar espacio al resto del payload del form.
export const MAX_IMAGE_SIZE_MB = 8;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;

export function isImageTooLarge(file: File): boolean {
  return file.size > MAX_IMAGE_SIZE_BYTES;
}

export function formatFileSizeMB(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

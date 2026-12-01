/** Reads a file into a data URL. Useful for local-only demos and offline fallbacks. */
export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Tedditor: FileReader did not return a data URL.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Tedditor: could not read the file.'));
    reader.readAsDataURL(file);
  });
}

/** `photo.final.jpg` → `photo.final` */
export function stripFileExtension(name: string): string {
  return name.replace(/\.[^./\\]+$/, '');
}

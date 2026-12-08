/** Stable color per string, used for initials avatars (no external avatar service). */
export class ColorHash {
  static color(text: string): string {
    let hash = 0;
    for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    return `hsl(${Math.abs(hash) % 360} 45% 48%)`;
  }

  static initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? [words[0], words.at(-1)] : [name.trim()];
    return letters.map((word) => word?.[0] ?? '').join('').toUpperCase() || '?';
  }
}

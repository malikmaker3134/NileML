/**
 * Helpers for validating and naming NileML (.nml) source files.
 */

export const NML_EXTENSION = '.nml';

export function isNmlFileName(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith(NML_EXTENSION);
}

export function ensureNmlFileName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[\\/:*?"<>|]+/g, '-');
  if (!cleaned) return `program${NML_EXTENSION}`;
  const withoutExt = cleaned.replace(/\.[^.]+$/, '');
  const base = withoutExt.trim() || 'program';
  return cleaned.toLowerCase().endsWith(NML_EXTENSION)
    ? cleaned
    : `${base}${NML_EXTENSION}`;
}

export function exampleFileName(exampleId: string): string {
  const slug = exampleId.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  return ensureNmlFileName(slug || 'program');
}

import type { Photo } from './db';
import { requestText } from './dialogs';
export function asDate(raw: unknown) {
  const m = String(raw).match(/^(\d{4})[:-](\d\d)[:-](\d\d)/);
  if (!m) return;
  const text = m.slice(1).join('-');
  if (+m[1] > 0 && Number.isFinite(Date.parse(text)) && new Date(text).toISOString().slice(0, 10) === text)
    return text;
}
export async function captureDate(
  file: File,
): Promise<Pick<Photo, 'captured' | 'dateSource' | 'datePending'>> {
  try {
    const { parse } = await import('exifr');
    const data = await parse(file, {
      pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate'],
      reviveValues: false,
    });
    const original = asDate(data?.DateTimeOriginal);
    if (original) return { captured: original, dateSource: 'EXIF' };
    const created = asDate(data?.CreateDate);
    if (created) return { captured: created, dateSource: 'Erstelldatum', datePending: true };
    const modified = asDate(data?.ModifyDate);
    if (modified) return { captured: modified, dateSource: 'Änderungsdatum', datePending: true };
  } catch {
    /* Bilder ohne lesbare Metadaten erhalten einen prüfbaren Dateivorschlag. */
  }
  const date = new Date(file.lastModified);
  return {
    captured: file.lastModified && Number.isFinite(+date) ? date.toLocaleDateString('sv-SE') : '',
    dateSource: 'Änderungsdatum',
    datePending: true,
  };
}
export async function accountingPhotos(files: File[], make: (file: File) => Photo) {
  const photos: Photo[] = [];
  let common = '';
  for (const file of files) {
    const photo = { ...make(file), ...(await captureDate(file)) };
    if (photo.datePending) {
      const date =
        common ||
        (await requestText(
          'Aufnahmedatum fehlt',
          file.name + ' – Datum bestätigen oder manuell eingeben (JJJJ-MM-TT)',
          photo.captured,
        ));
      if (date === null) return [];
      if (!date || !asDate(date) || date !== asDate(date))
        throw Error('Bitte ein gültiges Datum im Format JJJJ-MM-TT eingeben.');
      photo.captured = date;
      photo.dateSource = 'Manuell';
      photo.datePending = false;
      if (!common && files.length > 1) {
        const { confirmDialog } = await import('./dialogs');
        if (
          await confirmDialog('Datum auch für weitere Fotos ohne Aufnahmedatum verwenden?', {
            confirmLabel: 'Übernehmen',
            danger: false,
          })
        )
          common = date;
      }
    }
    photos.push(photo);
  }
  return photos;
}

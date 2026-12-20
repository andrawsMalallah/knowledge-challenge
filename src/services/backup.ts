import type { Session } from '../types/game';
import { readMedia } from './storage';
import { validateSession } from './sessionValidation';
import { hasImageSignature, validateImageBlob, IMAGE_MIMES, MAX_GAME_IMAGE_BYTES, imageExtension } from './imageValidation';
import type { QuestionHistory } from './questionHistory.mjs';
import { parseQuestionHistory } from './questionHistory.mjs';

/**
 * Portable backup: an uncompressed ("stored") ZIP with no external dependencies or
 * executable payloads. Version 2 adds history.json; version 1 archives remain importable.
 */
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAX_ARCHIVE_BYTES = 48 * 1024 * 1024;
const MAX_IMAGE_BYTES = MAX_GAME_IMAGE_BYTES;
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 65536;
/** manifest.json + session.json + history.json + images. */
const MAX_ENTRIES = 160;
const ACCEPTED_TYPES = new Set<string>(IMAGE_MIMES);

// ZIP record signatures and the "file name is UTF-8" flag (general purpose bit 11).
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const END_OF_DIRECTORY_SIGNATURE = 0x06054b50;
const UTF8_NAME_FLAG = 0x800;
const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_OF_DIRECTORY_SIZE = 22;
/** The end record may be followed by a comment of up to 65535 bytes. */
const MAX_END_RECORD_SEARCH = END_OF_DIRECTORY_SIZE + 65535;

interface ZipEntry { name: string; data: Uint8Array }
interface Manifest { format: 'arabic-trivia-backup'; version: 1 | 2; images: { source: string; file: string; mime: string }[] }

const crcTable = Array.from({ length: 256 }, (_unused, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(view: DataView, offset: number, value: number): void { view.setUint16(offset, value, true); }
function writeUint32(view: DataView, offset: number, value: number): void { view.setUint32(offset, value, true); }

/** Every legacy image a session references, deduplicated and sorted. */
function imagePaths(game: Session): string[] {
  return [...new Set([
    ...game.categories.map(category => category.image),
    ...game.tiles.map(tile => tile.question.image),
    ...(game.tie?.questions ?? []).map(question => question.image),
  ].filter((path): path is string => !!path))].sort();
}

function validPath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('..') && !/[\\\x00-\x1f?#]/.test(path);
}

function imageMime(source: string, blob: Blob): string {
  if (!validPath(source) || !ACCEPTED_TYPES.has(blob.type) || blob.size === 0 || blob.size > MAX_IMAGE_BYTES) {
    throw new Error('صورة غير صالحة في النسخة الاحتياطية');
  }
  return blob.type;
}

function zip(entries: ZipEntry[]): Blob {
  const chunks: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const filename = encoder.encode(name);
    const crc = crc32(data);

    const localHeader = new Uint8Array(LOCAL_HEADER_SIZE + filename.length);
    const local = new DataView(localHeader.buffer);
    writeUint32(local, 0, LOCAL_HEADER_SIGNATURE);
    writeUint16(local, 4, 20); // version needed to extract
    writeUint16(local, 6, UTF8_NAME_FLAG);
    writeUint16(local, 8, 0); // stored, no compression
    writeUint32(local, 14, crc);
    writeUint32(local, 18, data.length); // compressed size
    writeUint32(local, 22, data.length); // uncompressed size
    writeUint16(local, 26, filename.length);
    localHeader.set(filename, LOCAL_HEADER_SIZE);
    chunks.push(localHeader, data);

    const centralHeader = new Uint8Array(CENTRAL_HEADER_SIZE + filename.length);
    const central = new DataView(centralHeader.buffer);
    writeUint32(central, 0, CENTRAL_HEADER_SIGNATURE);
    writeUint16(central, 4, 20); // version made by
    writeUint16(central, 6, 20); // version needed to extract
    writeUint16(central, 8, UTF8_NAME_FLAG);
    writeUint32(central, 16, crc);
    writeUint32(central, 20, data.length);
    writeUint32(central, 24, data.length);
    writeUint16(central, 28, filename.length);
    writeUint32(central, 42, offset); // where the local header starts
    centralHeader.set(filename, CENTRAL_HEADER_SIZE);
    directory.push(centralHeader);

    offset += localHeader.length + data.length;
  }
  const directoryLength = directory.reduce((sum, header) => sum + header.length, 0);
  const endRecord = new Uint8Array(END_OF_DIRECTORY_SIZE);
  const end = new DataView(endRecord.buffer);
  writeUint32(end, 0, END_OF_DIRECTORY_SIGNATURE);
  writeUint16(end, 8, entries.length);
  writeUint16(end, 10, entries.length);
  writeUint32(end, 12, directoryLength);
  writeUint32(end, 16, offset);
  const result = new Blob([...chunks, ...directory, endRecord].map(bytes => new Uint8Array(bytes).buffer), { type: 'application/zip' });
  if (result.size > MAX_ARCHIVE_BYTES) throw new Error('النسخة الاحتياطية كبيرة جدًا');
  return result;
}

export async function exportBackup(session: Session, history: QuestionHistory): Promise<Blob> {
  const paths = imagePaths(session);
  if (paths.length > MAX_ENTRIES - 3) throw new Error('عدد الصور يتجاوز الحد المسموح');
  const validatedHistory = parseQuestionHistory(history);
  const manifest: Manifest = { format: 'arabic-trivia-backup', version: 2, images: [] };
  const entries: ZipEntry[] = [];
  for (const [index, path] of paths.entries()) {
    const blob = await readMedia(path);
    if (!blob) throw new Error(`صورة مفقودة: ${path}`);
    const mime = imageMime(path, blob);
    await validateImageBlob(blob, path);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const file = `media/${index.toString().padStart(3, '0')}.${imageExtension(mime)}`;
    manifest.images.push({ source: path, file, mime });
    entries.push({ name: file, data: bytes });
  }
  const sessionBytes = encoder.encode(JSON.stringify(session));
  const historyBytes = encoder.encode(JSON.stringify(validatedHistory));
  if (sessionBytes.length > MAX_JSON_BYTES || historyBytes.length > MAX_JSON_BYTES) throw new Error('بيانات اللعبة كبيرة جدًا');
  // Fixed order at the front of the archive: manifest, session, history, then images.
  entries.unshift({ name: 'history.json', data: historyBytes });
  entries.unshift({ name: 'session.json', data: sessionBytes });
  entries.unshift({ name: 'manifest.json', data: encoder.encode(JSON.stringify(manifest)) });
  return zip(entries);
}

/** Read an untrusted stored-only ZIP, rejecting anything this app would not have written. */
function unzipStored(buffer: ArrayBuffer): Map<string, Uint8Array> {
  if (buffer.byteLength < END_OF_DIRECTORY_SIZE || buffer.byteLength > MAX_ARCHIVE_BYTES) throw new Error('حجم النسخة الاحتياطية غير صالح');
  const data = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let end = -1;
  for (let position = data.length - END_OF_DIRECTORY_SIZE; position >= Math.max(0, data.length - MAX_END_RECORD_SEARCH); position--) {
    if (view.getUint32(position, true) === END_OF_DIRECTORY_SIGNATURE) {
      end = position;
      break;
    }
  }
  if (end < 0 || end + END_OF_DIRECTORY_SIZE + view.getUint16(end + 20, true) !== data.length) throw new Error('بنية ZIP غير صالحة');
  const count = view.getUint16(end + 10, true);
  const total = view.getUint16(end + 8, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (count !== total || count < 2 || count > MAX_ENTRIES || directoryOffset + directorySize !== end) throw new Error('فهرس ZIP غير صالح');

  const result = new Map<string, Uint8Array>();
  let position = directoryOffset;
  for (let entryIndex = 0; entryIndex < count; entryIndex++) {
    if (position + CENTRAL_HEADER_SIZE > end || view.getUint32(position, true) !== CENTRAL_HEADER_SIGNATURE) throw new Error('ZIP غير صالح');
    const flags = view.getUint16(position + 8, true);
    const method = view.getUint16(position + 10, true);
    const crc = view.getUint32(position + 16, true);
    const packedSize = view.getUint32(position + 20, true);
    const size = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const localOffset = view.getUint32(position + 42, true);
    const entryEnd = position + CENTRAL_HEADER_SIZE + nameLength + extraLength + commentLength;
    // Only stored, unencrypted entries with UTF-8 names, exactly as zip() writes them.
    if (method !== 0 || (flags & 1) || !(flags & UTF8_NAME_FLAG) || packedSize !== size || size > MAX_IMAGE_BYTES
      || nameLength === 0 || entryEnd > end) throw new Error('صيغة ZIP غير مدعومة');
    const name = decoder.decode(data.subarray(position + CENTRAL_HEADER_SIZE, position + CENTRAL_HEADER_SIZE + nameLength));
    if (!/^(manifest\.json|session\.json|history\.json|media\/[0-9]{3}\.(png|jpg|webp|avif|gif|svg))$/.test(name) || result.has(name)) {
      throw new Error('ملفات ZIP غير متوقعة');
    }
    if (localOffset + LOCAL_HEADER_SIZE > directoryOffset || view.getUint32(localOffset, true) !== LOCAL_HEADER_SIGNATURE
      || view.getUint16(localOffset + 8, true) !== 0) throw new Error('ترويسة ZIP غير متطابقة');
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + LOCAL_HEADER_SIZE + localNameLength + localExtraLength;
    const localName = () => decoder.decode(data.subarray(localOffset + LOCAL_HEADER_SIZE, localOffset + LOCAL_HEADER_SIZE + localNameLength));
    // Decode the local name only after the bounds check, so a truncated entry reports "damaged".
    if (dataStart + size > directoryOffset || localName() !== name) throw new Error('ملف ZIP تالف');
    const bytes = data.slice(dataStart, dataStart + size);
    if (crc32(bytes) !== crc) throw new Error('فشل التحقق من سلامة ZIP');
    result.set(name, bytes);
    position = entryEnd;
  }
  if (position !== end) throw new Error('فهرس ZIP تالف');
  return result;
}

export interface ImportedBackup { session: Session; history?: QuestionHistory; media: { source: string; blob: Blob }[] }

export function parseBackup(buffer: ArrayBuffer): ImportedBackup {
  const files = unzipStored(buffer);
  const manifestBytes = files.get('manifest.json');
  const sessionBytes = files.get('session.json');
  if (!manifestBytes || !sessionBytes || manifestBytes.length > MAX_MANIFEST_BYTES || sessionBytes.length > MAX_JSON_BYTES) {
    throw new Error('ملفات النسخة الاحتياطية ناقصة');
  }
  const manifest: Manifest = JSON.parse(decoder.decode(manifestBytes));
  const session: unknown = JSON.parse(decoder.decode(sessionBytes));
  if (manifest?.format !== 'arabic-trivia-backup' || ![1, 2].includes(manifest.version) || !Array.isArray(manifest.images)) {
    throw new Error('نسخة احتياطية غير مدعومة');
  }
  validateSession(session);
  const historyBytes = files.get('history.json');
  // Version 2 must carry history; version 1 must not.
  if ((manifest.version === 2 && (!historyBytes || historyBytes.length > MAX_JSON_BYTES)) || (manifest.version === 1 && historyBytes)) {
    throw new Error('سجل الأسئلة مفقود أو غير صالح');
  }
  const history = manifest.version === 2
    ? parseQuestionHistory(JSON.parse(decoder.decode(historyBytes!)))
    : undefined;
  const paths = imagePaths(session);
  const expectedFileCount = manifest.images.length + (manifest.version === 2 ? 3 : 2);
  if (manifest.images.length !== paths.length || files.size !== expectedFileCount || (manifest.version === 1 && historyBytes)) {
    throw new Error('صور اللعبة غير مكتملة');
  }
  const media: { source: string; blob: Blob }[] = [];
  const seen = new Set<string>();
  for (const item of manifest.images) {
    if (!item || typeof item.source !== 'string' || !paths.includes(item.source) || seen.has(item.source)
      || typeof item.file !== 'string' || !ACCEPTED_TYPES.has(item.mime)) throw new Error('مرجع صورة غير صالح');
    const bytes = files.get(item.file);
    if (!bytes || !bytes.length || bytes.length > MAX_IMAGE_BYTES || !hasImageSignature(bytes, item.mime)
      || !item.file.endsWith('.' + imageExtension(item.mime))) throw new Error('صورة مفقودة أو غير صالحة');
    seen.add(item.source);
    media.push({ source: item.source, blob: new Blob([new Uint8Array(bytes).buffer], { type: item.mime }) });
  }
  return { session, history, media };
}

/**
 * Decoding Dataverse web resource content, which the Web API returns as Base64
 * of the file's bytes (`webresource.content`). Shared by GridFormatter and
 * LinkButton. Nothing here throws.
 */

/** Decodes Base64 (ASCII whitespace ignored) to bytes, or `null` when the input isn't Base64. */
export function decodeBase64Bytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64.replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** Reads bytes as UTF-8, dropping a byte order mark, or `null` when they aren't valid UTF-8. */
export function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    // fatal: reject invalid UTF-8 rather than show U+FFFD; the BOM is dropped by default.
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Decodes Base64 (whitespace ignored) and reads the bytes as UTF-8. Returns
 * `null` when the input isn't Base64 or the bytes aren't valid UTF-8.
 */
export function decodeBase64Utf8(base64: string): string | null {
  const bytes = decodeBase64Bytes(base64);
  return bytes === null ? null : decodeUtf8(bytes);
}

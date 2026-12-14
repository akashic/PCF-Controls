import { decodeBase64Bytes, decodeBase64Utf8, decodeUtf8 } from "../src/base64";

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const base64 = (input: Uint8Array | string): string => {
  const bytes = typeof input === "string" ? utf8(input) : input;
  return btoa(String.fromCharCode(...bytes));
};

describe("decodeBase64Bytes", () => {
  it("decodes to the original bytes, including bytes above 0x7F", () => {
    const bytes = new Uint8Array([0, 1, 0x7f, 0x80, 0xff]);
    expect(decodeBase64Bytes(base64(bytes))).toEqual(bytes);
  });

  it("ignores whitespace and line breaks", () => {
    const encoded = base64("hello world");
    expect(decodeBase64Bytes(`${encoded.slice(0, 4)}\r\n ${encoded.slice(4)}\n`)).toEqual(utf8("hello world"));
  });

  it("decodes an empty string to no bytes", () => {
    expect(decodeBase64Bytes("")).toEqual(new Uint8Array([]));
  });

  it.each(["not base64!", "abc$", "a"])("rejects %p", (input) => {
    expect(decodeBase64Bytes(input)).toBeNull();
  });
});

describe("decodeUtf8", () => {
  it("reads UTF-8 and drops a byte order mark", () => {
    expect(decodeUtf8(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8("Café")]))).toBe("Café");
  });

  it("rejects bytes that aren't UTF-8", () => {
    expect(decodeUtf8(new Uint8Array([0x7b, 0xe9, 0x7d]))).toBeNull();
  });
});

describe("decodeBase64Utf8", () => {
  it("decodes UTF-8 text, including non-ASCII characters", () => {
    const text = '{"description":"Café – naïve ✓ 日本"}';
    expect(decodeBase64Utf8(base64(text))).toBe(text);
  });

  it("drops a UTF-8 byte order mark", () => {
    expect(decodeBase64Utf8(base64(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8("{}")])))).toBe("{}");
  });

  it("rejects input that isn't Base64", () => {
    expect(decodeBase64Utf8("not base64!")).toBeNull();
  });

  it("rejects bytes that aren't UTF-8 (e.g. a Windows-1252 file)", () => {
    expect(decodeBase64Utf8(base64(new Uint8Array([0x7b, 0x22, 0xe9, 0x22, 0x7d])))).toBeNull();
  });
});

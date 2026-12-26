/** Names a program gives itself ("Google Chrome"), read from its version resource. About 1 ms. */
export interface VersionNames {
  description: string;
  product: string;
}

type Reader = (file: string) => VersionNames;
let reader: Reader | null = null;

function createReader(): Reader {
  // Required lazily: the module only has a binary to load on the platform it runs on.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require("koffi") as typeof import("koffi");
  const version = koffi.load("version.dll");
  const sizeOf = version.func(
    "uint32_t __stdcall GetFileVersionInfoSizeW(str16 file, void *ignored)",
  );
  const read = version.func(
    "int __stdcall GetFileVersionInfoW(str16 file, uint32_t ignored, uint32_t size, void *data)",
  );
  const query = version.func(
    "int __stdcall VerQueryValueW(void *data, str16 key, _Out_ void **value, _Out_ uint32_t *length)",
  );

  return (file) => {
    const size = sizeOf(file, null) as number;
    if (!size) return { description: "", product: "" };
    const data = Buffer.alloc(size);
    if (!read(file, 0, size, data)) return { description: "", product: "" };
    const value = [null];
    const length = [0];
    const languages: string[] = [];
    if (query(data, "\\VarFileInfo\\Translation", value, length)) {
      const codes = koffi.decode(
        value[0],
        "uint16_t",
        length[0] / 2,
      ) as unknown as number[];
      for (let i = 0; i + 1 < codes.length; i += 2) {
        languages.push(
          [codes[i], codes[i + 1]]
            .map((code) => code.toString(16).padStart(4, "0"))
            .join(""),
        );
      }
    }
    // Some programs declare no language: these two are the usual ones.
    languages.push("040904b0", "040904e4");
    const text = (key: string): string => {
      for (const language of languages) {
        const path = `\\StringFileInfo\\${language}\\${key}`;
        if (query(data, path, value, length) && length[0] > 1) {
          // The value is the text itself: read as "str16" it would be taken for an address.
          return String(koffi.decode(value[0], "char16_t", length[0]))
            .split("\0")[0]
            .trim();
        }
      }
      return "";
    };
    return {
      description: text("FileDescription"),
      product: text("ProductName"),
    };
  };
}

export function readVersionNames(file: string): VersionNames {
  reader ??= createReader();
  return reader(file);
}

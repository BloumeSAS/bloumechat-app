/** Names of the running programs, read directly from Windows (kernel32 through koffi). */
const TH32CS_SNAPPROCESS = 0x2;

let reader: (() => string[]) | null = null;

function createReader(): () => string[] {
  // Required lazily: the module only has a binary to load on the platform it runs on.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require("koffi") as typeof import("koffi");
  const kernel32 = koffi.load("kernel32.dll");
  const entry = koffi.struct({
    dwSize: "uint32_t",
    cntUsage: "uint32_t",
    th32ProcessID: "uint32_t",
    th32DefaultHeapID: "uintptr_t",
    th32ModuleID: "uint32_t",
    cntThreads: "uint32_t",
    th32ParentProcessID: "uint32_t",
    pcPriClassBase: "int32_t",
    dwFlags: "uint32_t",
    szExeFile: koffi.array("char16_t", 260, "String"),
  });
  const entryPointer = koffi.inout(koffi.pointer(entry));
  const snapshot = kernel32.func("CreateToolhelp32Snapshot", "intptr_t", [
    "uint32_t",
    "uint32_t",
  ]);
  const first = kernel32.func("Process32FirstW", "int", [
    "intptr_t",
    entryPointer,
  ]);
  const next = kernel32.func("Process32NextW", "int", [
    "intptr_t",
    entryPointer,
  ]);
  const closeHandle = kernel32.func("CloseHandle", "int", ["intptr_t"]);

  return () => {
    const list = snapshot(TH32CS_SNAPPROCESS, 0) as number;
    if (list === -1) return [];
    const item: { dwSize: number; szExeFile?: string } = {
      dwSize: koffi.sizeof(entry),
    };
    const names: string[] = [];
    for (let found = first(list, item); found; found = next(list, item)) {
      names.push(item.szExeFile ?? "");
    }
    closeHandle(list);
    return names;
  };
}

export function listProcessNames(): string[] {
  reader ??= createReader();
  return reader();
}

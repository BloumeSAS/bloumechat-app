/**
 * The foreground window, read directly from Windows (user32/kernel32 through koffi). It replaces a
 * PowerShell process that stayed in memory for the whole session (about 40 MB).
 */
import path from "path";

export interface ForegroundWindow {
  handle: string;
  processName: string;
  title: string;
  exePath: string;
  pid: number;
}

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const MAX_CHARS = 1024;
const TH32CS_SNAPPROCESS = 0x2;
const STORE_FRAME = "applicationframehost";

type Reader = (handle?: number | bigint) => ForegroundWindow | null;
let reader: Reader | null = null;

function createReader(): Reader {
  // Required lazily: the module only has a binary to load on the platform it runs on.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require("koffi") as typeof import("koffi");
  const user32 = koffi.load("user32.dll");
  const kernel32 = koffi.load("kernel32.dll");
  const getForegroundWindow = user32.func(
    "uintptr_t __stdcall GetForegroundWindow()",
  );
  const getProcessIdOfWindow = user32.func(
    "uint32_t __stdcall GetWindowThreadProcessId(uintptr_t hWnd, _Out_ uint32_t *pid)",
  );
  const findChild = user32.func(
    "uintptr_t __stdcall FindWindowExW(uintptr_t parent, uintptr_t after, str16 className, str16 title)",
  );
  const getWindowText = user32.func(
    "int __stdcall GetWindowTextW(uintptr_t hWnd, void *text, int max)",
  );
  const openProcess = kernel32.func(
    "uintptr_t __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)",
  );
  const queryImageName = kernel32.func(
    "int __stdcall QueryFullProcessImageNameW(uintptr_t process, uint32_t flags, void *name, _Inout_ uint32_t *size)",
  );
  const closeHandle = kernel32.func(
    "int __stdcall CloseHandle(uintptr_t handle)",
  );
  const text = Buffer.alloc(MAX_CHARS * 2);

  // Process list, for programs that refuse to be opened (anti-cheat protected games): their name
  // is still listed, only the path is not.
  const entry = koffi.struct("PROCESSENTRY32W", {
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
  const snapshot = kernel32.func(
    "intptr_t __stdcall CreateToolhelp32Snapshot(uint32_t flags, uint32_t pid)",
  );
  const first = kernel32.func(
    "int __stdcall Process32FirstW(intptr_t snapshot, _Inout_ PROCESSENTRY32W *entry)",
  );
  const next = kernel32.func(
    "int __stdcall Process32NextW(intptr_t snapshot, _Inout_ PROCESSENTRY32W *entry)",
  );
  const listedName = (pid: number): string => {
    const list = snapshot(TH32CS_SNAPPROCESS, 0) as number;
    if (list === -1) return "";
    const item = { dwSize: koffi.sizeof(entry) } as {
      dwSize: number;
      th32ProcessID?: number;
      szExeFile?: string;
    };
    let found = first(list, item) as number;
    while (found && item.th32ProcessID !== pid) {
      found = next(list, item) as number;
    }
    closeHandle(list);
    return found ? (item.szExeFile ?? "") : "";
  };

  const programOf = (window: number | bigint) => {
    const pid: number[] = [0];
    getProcessIdOfWindow(window, pid);
    if (!pid[0]) return null;
    let exePath = "";
    const processHandle = openProcess(
      PROCESS_QUERY_LIMITED_INFORMATION,
      0,
      pid[0],
    ) as number | bigint;
    if (processHandle) {
      const size = [MAX_CHARS];
      if (queryImageName(processHandle, 0, text, size)) {
        exePath = text.toString("utf16le", 0, size[0] * 2);
      }
      closeHandle(processHandle);
    }
    const file = exePath ? path.win32.basename(exePath) : listedName(pid[0]);
    if (!file) return null;
    return {
      pid: pid[0],
      exePath,
      processName: file.replace(/\.exe$/i, ""),
    };
  };

  return (wanted) => {
    const handle = wanted ?? (getForegroundWindow() as number | bigint);
    if (!handle) return null;
    const length = getWindowText(handle, text, MAX_CHARS) as number;
    const title = text.toString("utf16le", 0, Math.max(0, length) * 2);

    let program = programOf(handle);
    // Store apps are drawn inside a frame of Windows: the real program is the one of the window in it.
    if (program?.processName.toLowerCase() === STORE_FRAME) {
      const inside = findChild(
        handle,
        0,
        "Windows.UI.Core.CoreWindow",
        null,
      ) as number | bigint;
      program = (inside && programOf(inside)) || program;
    }
    return program && { handle: String(handle), title, ...program };
  };
}

/** The window in front, or the one given (diagnostics). */
export function readForegroundWindow(
  handle?: number | bigint,
): ForegroundWindow | null {
  reader ??= createReader();
  return reader(handle);
}

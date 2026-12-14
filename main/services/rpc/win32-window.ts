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
}

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const MAX_CHARS = 1024;

type Reader = () => ForegroundWindow | null;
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

  return () => {
    const handle = getForegroundWindow() as number | bigint;
    if (!handle) return null;
    const pid: number[] = [0];
    getProcessIdOfWindow(handle, pid);
    if (!pid[0]) return null;

    const length = getWindowText(handle, text, MAX_CHARS) as number;
    const title = text.toString("utf16le", 0, Math.max(0, length) * 2);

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
    if (!exePath) return null;
    return {
      handle: String(handle),
      processName: path.win32.basename(exePath).replace(/\.exe$/i, ""),
      title,
      exePath,
    };
  };
}

export function readForegroundWindow(): ForegroundWindow | null {
  reader ??= createReader();
  return reader();
}

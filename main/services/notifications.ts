import {
  type BrowserWindow,
  ipcMain,
  nativeImage,
  Notification,
} from "electron";

/** A notification icon is a small avatar; anything bigger is refused rather than decoded. */
const MAX_NOTIFICATION_ICON_CHARS = 300_000;
const MAX_REPLY_CHARS = 4_000;
/** Kept alive: a collected notification no longer reports clicks and replies. */
const MAX_LIVE = 20;
const live = new Set<Notification>();

const text = (value: unknown) =>
  typeof value === "string" ? value : undefined;

function keep(notification: Notification) {
  live.add(notification);
  if (live.size > MAX_LIVE) live.delete(live.values().next().value!);
}

/** Message notifications of the site; a reply typed in one goes back to the site, which sends it. */
export function registerNotifications(
  getMainWindow: () => BrowserWindow | null,
  appIcon: Electron.NativeImage,
) {
  ipcMain.on("show-notification", (_event, raw: unknown) => {
    if (!raw || typeof raw !== "object") return;
    const data = raw as Record<string, unknown>;
    if (typeof data.title !== "string" || typeof data.body !== "string") return;
    if (data.title.length > 256 || data.body.length > 1024) return;

    const icon = text(data.icon);
    const customIcon =
      icon?.startsWith("data:image/") &&
      icon.length <= MAX_NOTIFICATION_ICON_CHARS
        ? nativeImage.createFromDataURL(icon)
        : null;
    const channelPublicId = text(data.channelPublicId);
    const replyPlaceholder = text(data.replyPlaceholder)?.slice(0, 100);

    const notification = new Notification({
      title: data.title,
      body: data.body,
      icon: customIcon && !customIcon.isEmpty() ? customIcon : appIcon,
      hasReply: !!channelPublicId && !!replyPlaceholder,
      replyPlaceholder,
    });
    keep(notification);

    const mainWindow = getMainWindow();
    if (mainWindow && !mainWindow.isFocused()) mainWindow.flashFrame(true);

    notification.on("click", () => {
      const win = getMainWindow();
      win?.show();
      win?.focus();
      win?.flashFrame(false);
      win?.webContents.send("notification-click", {
        channelPublicId,
        serverPublicId: text(data.serverPublicId),
        authorPublicId: text(data.authorPublicId),
      });
      live.delete(notification);
    });

    notification.on("reply", ({ reply }) => {
      const content = reply?.trim().slice(0, MAX_REPLY_CHARS);
      if (!content) return;
      const win = getMainWindow();
      win?.flashFrame(false);
      win?.webContents.send("notification-reply", { channelPublicId, content });
      live.delete(notification);
    });

    notification.show();
  });
}

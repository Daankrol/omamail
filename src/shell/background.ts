// Running in the background on Linux and Windows, the way macOS already did:
// closing the window hides it and the app keeps checking mail, with an icon
// in the system tray (a StatusNotifierItem on Linux: the Omarchy bar shows it)
// that shows the window again, checks mail now, or quits. Started with
// `--background` (at login), the window hides as soon as it has mounted.
import { effect } from "nsh";
import { Application, Tray, Window } from "nsh/desktop";
import { Backend } from "omamail-native";
import trayIcon from "../../assets/icon.png";
import { bringToFront } from "./windowFocus";

export interface BackgroundOptions {
  /** Unread Inbox messages across the signed-in accounts. */
  unread: () => number;
  /** Checks every mailbox for new mail now. */
  checkNow: () => void;
}

/** The tray's tooltip: the app's name, with the unread count when there is one. */
export function trayTooltip(unread: number): string {
  return unread > 0 ? `Omamail: ${unread} unread` : "Omamail";
}

function launchedInBackground(): boolean {
  try {
    return Backend.launchedInBackground() === true;
  } catch {
    return false;
  }
}

/** Hides the window of a `--background` launch once it is on screen. */
export function hideIfLaunchedInBackground() {
  if (!launchedInBackground()) return;
  setTimeout(() => Window.get("main")?.hide(), 0);
}

/** Keeps the tray icon in step with the unread count, for as long as the app runs. */
export function startTray(options: BackgroundOptions) {
  effect(() => {
    const unread = options.unread();
    try {
      Tray.set({
        icon: trayIcon,
        tooltip: trayTooltip(unread),
        title: unread > 0 ? [{ text: String(unread) }] : undefined,
        onClick: () => bringToFront(),
        menu: [
          { label: "Open Omamail", onSelect: () => bringToFront() },
          { label: "Check for new mail", onSelect: () => options.checkNow() },
          { type: "separator" },
          { label: "Quit Omamail", onSelect: () => Application.quit() },
        ],
      });
    } catch {
      // No tray on this desktop (or a headless test host): the window's own
      // launcher still shows it again.
    }
  });
}

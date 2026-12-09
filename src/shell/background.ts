// Running in the background on Linux and Windows, the way macOS already did:
// closing the window hides it and the app keeps checking mail, with an icon
// in the system tray (a StatusNotifierItem on Linux: the Omarchy bar shows it)
// that shows the window again, checks mail now, or quits. Started with
// `--background` (at login), the window hides once it has first shown.
import { effect, untracked } from "nsh";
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

/** How long a `--background` launch waits for its window to show before it
 * hides it anyway. */
const SHOW_TIMEOUT_MS = 3000;

/** Hides the window of a `--background` launch once it is on screen.
 *
 * Not before: a GTK window hidden before it was ever mapped and focused
 * comes back from the tray with its text fields dead to the keyboard under
 * an input method (fcitx5 over Wayland text-input): the field takes the
 * caret but no typed text. Hidden after it has shown, it comes back whole,
 * as closing and reopening it from the tray does. */
export function hideIfLaunchedInBackground() {
  if (!launchedInBackground()) return;
  const started = Date.now();
  const poll = setInterval(() => {
    const state = untracked(() => Window.get("main")?.state() ?? null);
    const shown = !!state?.visible && state.focused;
    if (!shown && Date.now() - started < SHOW_TIMEOUT_MS) return;
    clearInterval(poll);
    // A moment later, so the platform finishes focusing it first.
    setTimeout(() => Window.get("main")?.hide(), 100);
  }, 50);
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

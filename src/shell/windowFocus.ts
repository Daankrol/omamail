// Brings the mail window in front of the person who pressed a notification:
// the NSH form of omarchy/ui/hyprland/WindowFocus.qml. Qt asked Hyprland to
// focus the window by its title and retried while a just-summoned window was
// still being mapped; NSH's `WindowRef.focus()` shows, raises and focuses the
// window on every desktop (Hyprland included, through the platform), so one
// call is the whole of it. Features that open a message from a notification
// call this after opening it.
import { platform } from "nsh";
import { windows } from "nsh/desktop";
import { isApple } from "../ui";

/** Closing the mail window hides it rather than ending the app, so mail is
 * still checked: macOS, where an app stays in the Dock with no window and the
 * Dock icon shows it again, and the other desktops, where the tray icon (and
 * launching the app again) shows it. Phones and the web have no such close. */
export function hidesOnClose(): boolean {
  return isApple() || platform.desktop;
}

export function bringToFront(id = "main"): boolean {
  try {
    const window = windows().find((w) => w.id === id) ?? windows()[0];
    if (!window) return false;
    window.focus();
    return true;
  } catch {
    // No desktop windows (mobile, the web): nothing to raise.
    return false;
  }
}

/** How long a notification press leaves the platform to show the window
 * before asking for attention. */
const PLATFORM_SHOW_MS = 300;

/** Brings the window forward after a notification press.
 *
 * The platform already brings the app to the front on a press (NSH's
 * `Notifications.on("press")`): on Linux it maps the hidden window, though
 * without focus. A `focus()` on top of that maps the window a second time,
 * two toplevels on Hyprland, the newer one laid out at the older one's
 * size, so its dialogs sit off-centre and take no clicks. So only ask for
 * attention once the platform's show has landed: the desktop focuses a
 * window that asks right after its notification was pressed (Omarchy's
 * notifications do). */
export function bringToFrontOnceShown(id = "main"): void {
  setTimeout(() => {
    try {
      (windows().find((w) => w.id === id) ?? windows()[0])?.requestAttention();
    } catch {
      // No desktop windows (mobile, the web): nothing to raise.
    }
  }, PLATFORM_SHOW_MS);
}

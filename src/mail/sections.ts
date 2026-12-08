// Inbox sections: People, Newsletters and Notifications. The backend decides
// which one a message belongs in (`category` on a summary, from
// core/src/message/category.rs); this module only says when the sections
// apply and which rows a section shows. Nothing here touches the screen.
import type { Summary } from "./listModel";

export type Section = "people" | "newsletters" | "notifications";

export interface SectionEntry {
  key: Section;
  label: string;
  /** A Lucide name, as `Tab` takes it. */
  icon: string;
  /** The empty list's title. */
  empty: string;
}

export const SECTIONS: readonly SectionEntry[] = [
  { key: "people", label: "People", icon: "users", empty: "No mail from people" },
  { key: "newsletters", label: "Newsletters", icon: "newspaper", empty: "No newsletters" },
  { key: "notifications", label: "Notifications", icon: "bell", empty: "No notifications" },
];

export const DEFAULT_SECTION: Section = "people";

export function isSection(value: unknown): value is Section {
  return SECTIONS.some((s) => s.key === value);
}

/** A row's section; a row cached before sections existed counts as People. */
export function sectionOf(row: Summary): Section {
  return isSection(row.category) ? row.category : DEFAULT_SECTION;
}

/** Sections split the Focused Inbox only, and never a search's answer. */
export function sectionsApply(mailboxKey: string, query: string, focused = true): boolean {
  return focused && mailboxKey === "inbox" && query.trim() === "";
}

export function rowsIn(rows: readonly Summary[], section: Section): Summary[] {
  return rows.filter((row) => sectionOf(row) === section);
}

/** Unread rows per section, over the rows loaded so far. */
export function unreadBySection(rows: readonly Summary[]): Record<Section, number> {
  const counts: Record<Section, number> = { people: 0, newsletters: 0, notifications: 0 };
  for (const row of rows) if (row.unread) counts[sectionOf(row)] += 1;
  return counts;
}

/** How many rows a section wants on screen before the list stops paging in more for it. */
export const SECTION_FILL = 25;
/** The most pages fetched on a section's behalf alone, so a quiet section cannot page through a whole mailbox. */
export const SECTION_FILL_PAGES = 4;

/** Whether the list should fetch another page so the open section fills the screen. */
export function shouldFill(visible: number, pagesFetched: number, hasMore: boolean, busy: boolean): boolean {
  return hasMore && !busy && visible < SECTION_FILL && pagesFetched < SECTION_FILL_PAGES;
}

export function emptyTitle(section: Section): string {
  return SECTIONS.find((s) => s.key === section)?.empty ?? "Nothing here";
}

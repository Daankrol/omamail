import { expect, test } from "nsh/test";
import type { Summary } from "./listModel";
import * as S from "./sections";

function row(id: string, category: unknown, unread = false): Summary {
  return { id, subject: id, snippet: "", date: null, time: "", unread, starred: false, category };
}

test("a row goes in the section the backend named, People when it named none", () => {
  expect(S.sectionOf(row("1", "newsletters"))).toBe("newsletters");
  expect(S.sectionOf(row("2", "notifications"))).toBe("notifications");
  expect(S.sectionOf(row("3", undefined))).toBe("people");
  expect(S.sectionOf(row("4", "promotions"))).toBe("people");
});

test("sections split the Inbox only, and not a search", () => {
  expect(S.sectionsApply("inbox", "")).toBe(true);
  expect(S.sectionsApply("inbox", "from:anna")).toBe(false);
  expect(S.sectionsApply("starred", "")).toBe(false);
});

test("a section shows its own rows in order, and counts unread per section", () => {
  const rows = [row("a", "people", true), row("b", "newsletters", true), row("c", undefined), row("d", "newsletters", true)];
  expect(S.rowsIn(rows, "people").map((r) => r.id)).toEqual(["a", "c"]);
  expect(S.unreadBySection(rows)).toEqual({ people: 1, newsletters: 2, notifications: 0 });
});

test("a short section pages in more, but only a few pages and never twice at once", () => {
  expect(S.shouldFill(3, 0, true, false)).toBe(true);
  expect(S.shouldFill(3, 0, true, true)).toBe(false);
  expect(S.shouldFill(3, 0, false, false)).toBe(false);
  expect(S.shouldFill(S.SECTION_FILL, 0, true, false)).toBe(false);
  expect(S.shouldFill(3, S.SECTION_FILL_PAGES, true, false)).toBe(false);
});

// The Inbox's sections as a row of tabs above the list: People, Newsletters
// and Notifications, each with the unread count of the rows loaded so far.
// Shown only while the Inbox is open and no search is running
// (src/mail/sections.ts); the backend decides which section a message is in.
import { Scroll } from "nsh";
import { CountBadge, LINE, Tab, Tabs, cx } from "../../ui";
import { isSection, SECTIONS } from "../../mail/sections";
import { listStore } from "./store";
import { listWidth } from "./Row";

/** Below this list width the tabs drop their icons, so all three labels fit. */
const ICONS_FROM = 560;

export function SectionTabs() {
  // Each tab as wide as its label; the row scrolls sideways rather than
  // squeezing labels into each other in a narrow list.
  return (
    <Scroll horizontal testID="section-tabs-row" class={cx("border-b", LINE.divider)} contentClass="min-w-full flex-row px-2 pt-1">
    <Tabs
      testID="section-tabs"
      value={listStore.section()}
      variant="underline"
      size="small"
      accessibilityLabel="Inbox sections"
      class="border-b-0"
      onChange={(e) => {
        if (isSection(e.value)) listStore.openSection(e.value);
      }}
    >
      <Each of={SECTIONS} key={(s) => s.key}>
        {(section) => (
          <Tab
            testID={`section-tab-${section().key}`}
            value={section().key}
            label={section().label}
            icon={listWidth() >= ICONS_FROM ? (section().icon as never) : null}
            suffix={
              listStore.sectionUnread()[section().key] > 0 ? (
                <CountBadge
                  count={listStore.sectionUnread()[section().key]}
                  noun="unread"
                  variant={listStore.section() === section().key ? "accent" : "quiet"}
                />
              ) : undefined
            }
          />
        )}
      </Each>
    </Tabs>
    </Scroll>
  );
}

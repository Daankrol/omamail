// Settings → Calendars with a Google account connected for its calendars
// alone beside the fixture's Gmail mailbox. It reaches nothing on this machine.
import { FIXTURE_CALENDARS, FIXTURE_CONNECTIONS, useCalendarFixture } from "./fixture";
import { mountCalendar } from "./mountCalendar";

useCalendarFixture(FIXTURE_CALENDARS, FIXTURE_CONNECTIONS);
mountCalendar("flexoki-light", "settings");

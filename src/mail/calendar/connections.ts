// Google accounts connected for their calendars alone (google-calendars.json).
// A Google account need not have Gmail: one signed up with another address
// still has Google Calendar. It is no mailbox, so it stays out of the account
// list; its grant sits in the keyring under its address as a Gmail mailbox's
// does, and the backend lets calendar requests use it only while it is listed
// here (core/src/calendar/connections.rs reads the same file).
// The file arrives untrusted: an entry that is not a plain address is skipped.

export var VERSION = 1
export var FILE = "google-calendars.json"
var MAX_ACCOUNTS = 64

export interface Connections {
  version: number
  accounts: { email: string }[]
}

export function empty(): Connections {
  return { version: VERSION, accounts: [] }
}

/** A plain address, lower-cased, or "" when the value is not one. */
export function address(value: unknown): string {
  var text = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (text === "" || text.length > 1024 || text.indexOf("@") <= 0 || text.indexOf(":") >= 0) return ""
  return /[\s\u0000-\u001f\u007f]/.test(text) ? "" : text
}

export function load(text: unknown): Connections {
  var raw: any = null
  try { raw = JSON.parse(String(text ?? "")) } catch { return empty() }
  if (!raw || typeof raw !== "object" || raw.version !== VERSION || !Array.isArray(raw.accounts)) return empty()
  var next = empty()
  for (var i = 0; i < raw.accounts.length && next.accounts.length < MAX_ACCOUNTS; i++) {
    next = add(next, raw.accounts[i] && raw.accounts[i].email)
  }
  return next
}

export function serialize(list: Connections): string {
  return JSON.stringify({ version: VERSION, accounts: list.accounts.map((entry) => ({ email: entry.email })) }, null, 2)
}

export function emails(list: Connections | null | undefined): string[] {
  return list ? list.accounts.map((entry) => entry.email) : []
}

export function has(list: Connections | null | undefined, email: unknown): boolean {
  var wanted = address(email)
  return wanted !== "" && emails(list).indexOf(wanted) >= 0
}

export function add(list: Connections | null | undefined, email: unknown): Connections {
  var base = list || empty()
  var wanted = address(email)
  if (wanted === "" || has(base, wanted) || base.accounts.length >= MAX_ACCOUNTS) return { version: VERSION, accounts: base.accounts.slice() }
  return { version: VERSION, accounts: base.accounts.concat([{ email: wanted }]) }
}

export function remove(list: Connections | null | undefined, email: unknown): Connections {
  var base = list || empty()
  var wanted = address(email)
  return { version: VERSION, accounts: base.accounts.filter((entry) => entry.email !== wanted) }
}

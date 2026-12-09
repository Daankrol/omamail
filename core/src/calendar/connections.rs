//! Google accounts connected for their calendars alone (`google-calendars.json`).
//!
//! A Google account need not have Gmail: one signed up with another address
//! still has Google Calendar. Such an account is no mailbox, so it is not in
//! the account registry; the UI keeps it in this file instead, and its grant
//! sits in the keyring under its address exactly as a Gmail mailbox's does.
//! The file only says which grants calendar requests may use. It names no
//! server and no secret, and a grant still has to exist for any request to
//! be made.
use serde_json::Value;

/// The UI's config file listing the connected accounts.
pub const FILE: &str = "google-calendars.json";
const MAX_ACCOUNTS: usize = 64;

/// The connected addresses, lower-cased: `{"version":1,"accounts":[{"email":…}]}`.
/// An entry that is not a plain address is skipped, never repaired.
pub fn parse(text: &str) -> Vec<String> {
    let Ok(raw) = serde_json::from_str::<Value>(text) else {
        return Vec::new();
    };
    if raw["version"] != 1 {
        return Vec::new();
    }
    let mut accounts: Vec<String> = Vec::new();
    for entry in raw["accounts"].as_array().into_iter().flatten() {
        let Some(email) = entry["email"].as_str().map(str::trim) else {
            continue;
        };
        if email.is_empty()
            || email.len() > 1024
            || !email.contains('@')
            || email.contains(':')
            || email.chars().any(|c| c.is_control() || c.is_whitespace())
        {
            continue;
        }
        let email = email.to_lowercase();
        if !accounts.contains(&email) {
            accounts.push(email);
        }
        if accounts.len() >= MAX_ACCOUNTS {
            break;
        }
    }
    accounts
}

/// Whether `account` is connected for its Google calendars.
pub fn google(account: &str) -> Result<bool, &'static str> {
    let account = account.trim().to_lowercase();
    let text = crate::platform::app_config::read(FILE)?;
    Ok(text.is_some_and(|text| parse(&text).contains(&account)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_only_plain_addresses_of_the_known_version() {
        let text = r#"{"version":1,"accounts":[{"email":"Me@Example.org"},{"email":"me@example.org"},
            {"email":"imap:other@example.org"},{"email":"no address"},{"email":""},{"name":"x"},"x@y"]}"#;
        assert_eq!(parse(text), vec!["me@example.org".to_owned()]);
        assert!(parse(r#"{"version":2,"accounts":[{"email":"me@example.org"}]}"#).is_empty());
        assert!(parse("not json").is_empty());
        assert!(parse(r#"{"version":1,"accounts":{}}"#).is_empty());
    }

    #[test]
    fn keeps_a_bounded_number_of_accounts() {
        let entries: Vec<String> = (0..100)
            .map(|i| format!(r#"{{"email":"a{i}@example.org"}}"#))
            .collect();
        let text = format!(r#"{{"version":1,"accounts":[{}]}}"#, entries.join(","));
        assert_eq!(parse(&text).len(), MAX_ACCOUNTS);
    }
}

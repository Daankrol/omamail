//! Which inbox section a message belongs in: `people`, `newsletters` or
//! `notifications`. Decided from headers only, so a list row can be sorted
//! without its body:
//!
//! 1. A provider's own category wins where it has one (Gmail's
//!    `CATEGORY_PROMOTIONS`, `CATEGORY_UPDATES`, ...).
//! 2. `Auto-Submitted` other than `no` (RFC 3834) is a machine writing on its
//!    own behalf: a notification.
//! 3. A mailing list (`List-Id`, `List-Unsubscribe`, or `Precedence: bulk` /
//!    `list`) is a newsletter.
//! 4. A sender whose address names no person (`noreply@`, `TrackingUpdates@`,
//!    `notificatie.post.example`, ...), or mail sent through a bulk-mail service
//!    (`Feedback-ID`, `X-SES-Outgoing`, ...), is a notification.
//! 5. Everything else is from people.

use super::content::header;
use serde_json::Value;

pub const PEOPLE: &str = "people";
pub const NEWSLETTERS: &str = "newsletters";
pub const NOTIFICATIONS: &str = "notifications";

/// Headers that bulk-mail services (Amazon SES, SendGrid, Mailgun, Mandrill,
/// Postmark, Gmail's bulk-sender feedback loop) add: a machine sent it.
pub const SERVICE_HEADERS: &[&str] = &[
    "Feedback-ID",
    "X-SES-Outgoing",
    "X-SG-EID",
    "X-Mailgun-Sid",
    "X-MC-User",
    "X-PM-Message-Id",
];

/// Whole local parts, or `-`/`_`/`.`/`+`-separated words in one, that name a
/// role rather than a person.
const ROLE_WORDS: &[&str] = &[
    "alert", "alerts", "account", "accounts", "auto", "automated", "billing", "bounce", "bounces",
    "confirm", "confirmation", "contact", "delivery", "hello", "info", "invoice", "invoices",
    "klantenservice", "mail", "mailer", "marketing", "news", "newsletter", "nieuwsbrief", "notify",
    "order", "orders", "postmaster", "receipt", "receipts", "security", "service", "services",
    "shipping", "support", "system", "team", "tracking", "update", "updates", "verify", "web", "webmaster", "website", "online",
];

/// Fragments that name a role wherever they appear in a local part
/// (`TrackingUpdates`, `account-security-noreply`, `pkginfo`).
const ROLE_FRAGMENTS: &[&str] = &[
    "noreply", "no-reply", "no_reply", "donotreply", "do-not-reply", "do_not_reply", "notification",
    "notificatie", "mailer-daemon", "tracking", "updates", "newsletter", "nieuwsbrief", "no.reply",
    "service", "klant", "digest", "weekly", "overzicht",
];

/// Labels of a sending subdomain (`notificatie.post.example`, `email.shop.example`):
/// people write from the organisation's own domain, machines from these.
const SENDING_SUBDOMAINS: &[&str] = &[
    "accountprotection", "alerts", "bounce", "comms", "communications", "e", "em", "email", "info",
    "mail", "mailer", "mailing", "marketing", "mc", "news", "newsletter", "notification",
    "notifications", "notificatie", "notify", "order", "orders", "t", "updates", "message",
    "messages", "msg", "infos",
];

/// Words that make a hyphenated domain a sending domain (`infos-airline.example`,
/// `news-shop.example`). Narrower than the subdomain list: `mail-anna.example`
/// can be a person's own.
const SENDING_DOMAIN_WORDS: &[&str] = &[
    "info", "infos", "news", "newsletter", "email", "mailing", "marketing", "notification",
    "notifications",
];

fn gmail_category(labels: &[Value]) -> Option<&'static str> {
    labels.iter().find_map(|label| match label.as_str()? {
        "CATEGORY_PROMOTIONS" | "CATEGORY_FORUMS" => Some(NEWSLETTERS),
        "CATEGORY_UPDATES" | "CATEGORY_SOCIAL" => Some(NOTIFICATIONS),
        "CATEGORY_PERSONAL" => Some(PEOPLE),
        _ => None,
    })
}

fn sender_address(from: &str) -> &str {
    match (from.rfind('<'), from.rfind('>')) {
        (Some(open), Some(close)) if open < close => from[open + 1..close].trim(),
        _ => from.trim(),
    }
}

fn automated_sender(from: &str) -> bool {
    let Some((local, domain)) = sender_address(from).rsplit_once('@') else {
        return false;
    };
    let local = local.trim().to_ascii_lowercase();
    let domain = domain.trim().to_ascii_lowercase();
    if ROLE_FRAGMENTS.iter().any(|f| local.contains(f)) || local.ends_with("info") {
        return true;
    }
    if local.split(['-', '_', '.', '+']).any(|word| ROLE_WORDS.contains(&word)) {
        return true;
    }
    // Every label but the last two (`post.example`): a country's second level
    // such as `co.uk` leaves one label too many, which only ever errs towards
    // checking a real subdomain.
    let labels: Vec<&str> = domain.split('.').collect();
    if labels.len() > 2 && labels[..labels.len() - 2].iter().any(|l| SENDING_SUBDOMAINS.contains(l)) {
        return true;
    }
    // A sending domain of its own beside the brand's (`infos-airline.example`).
    labels.len() >= 2
        && labels[labels.len() - 2]
            .split('-')
            .any(|part| part != labels[labels.len() - 2] && SENDING_DOMAIN_WORDS.contains(&part))
}

/// The section a Gmail-shaped message (headers under `payload.headers`,
/// labels under `labelIds`) belongs in.
pub fn classify(message: &Value) -> &'static str {
    let labels = message["labelIds"].as_array().map(Vec::as_slice).unwrap_or_default();
    if let Some(category) = gmail_category(labels) {
        return category;
    }
    let auto = header(message, "Auto-Submitted").trim().to_ascii_lowercase();
    if !auto.is_empty() && auto != "no" {
        return NOTIFICATIONS;
    }
    let precedence = header(message, "Precedence").trim().to_ascii_lowercase();
    if !header(message, "List-Id").trim().is_empty()
        || !header(message, "List-Unsubscribe").trim().is_empty()
        || precedence == "bulk"
        || precedence == "list"
    {
        return NEWSLETTERS;
    }
    if automated_sender(&header(message, "From"))
        || SERVICE_HEADERS
            .iter()
            .any(|name| !header(message, name).trim().is_empty())
    {
        return NOTIFICATIONS;
    }
    PEOPLE
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn message(headers: &[(&str, &str)], labels: &[&str]) -> Value {
        let headers: Vec<Value> = headers
            .iter()
            .map(|(name, value)| json!({"name": name, "value": value}))
            .collect();
        json!({"labelIds": labels, "payload": {"headers": headers}})
    }

    #[test]
    fn a_person_writing_is_people() {
        let m = message(&[("From", "Anna de Vries <anna@example.org>")], &["INBOX"]);
        assert_eq!(classify(&m), PEOPLE);
    }

    #[test]
    fn a_mailing_list_is_a_newsletter() {
        for header in [
            ("List-Unsubscribe", "<https://news.example.org/u?x=1>"),
            ("List-Id", "Weekly <weekly.example.org>"),
            ("Precedence", "bulk"),
        ] {
            let m = message(&[("From", "Shop <hello@shop.example>"), header], &[]);
            assert_eq!(classify(&m), NEWSLETTERS, "{header:?}");
        }
    }

    #[test]
    fn automated_senders_are_notifications() {
        for from in [
            "Post <noreply@post.example>",
            "Forge <notifications@forge.example>",
            "no-reply+abc@accounts.example.com",
            "Bank <alerts@bank.example>",
            "MAILER-DAEMON@mx.example.org",
            "Carrier <TrackingUpdates@carrier.example>",
            "Software Co <account-security-noreply@accountprotection.software.example>",
            "Parcels <pkginfo@parcels.example>",
            "Post <verzending@notificatie.post.example>",
            "Laptop Maker <maker@email.maker.example>",
            "onlineservice@carrier.example",
            "Carrier <carrier@message.carrier.example>",
            "klantmonitor@survey.example",
            "website@petitions.example",
            "Airline_Name@infos-airline.example",
            "news.weekoverzicht@mail.example",
            "Store <no.reply@store.example>",
        ] {
            let m = message(&[("From", from)], &[]);
            assert_eq!(classify(&m), NOTIFICATIONS, "{from}");
        }
    }

    #[test]
    fn auto_submitted_beats_a_list_header() {
        let m = message(
            &[
                ("From", "Shop <hello@shop.example>"),
                ("Auto-Submitted", "auto-generated"),
                ("List-Unsubscribe", "<mailto:leave@shop.example>"),
            ],
            &[],
        );
        assert_eq!(classify(&m), NOTIFICATIONS);
        let m = message(&[("From", "anna@example.org"), ("Auto-Submitted", "no")], &[]);
        assert_eq!(classify(&m), PEOPLE);
    }

    #[test]
    fn gmail_categories_win() {
        let m = message(&[("From", "noreply@x.example")], &["CATEGORY_PERSONAL"]);
        assert_eq!(classify(&m), PEOPLE);
        let m = message(&[("From", "anna@example.org")], &["CATEGORY_PROMOTIONS"]);
        assert_eq!(classify(&m), NEWSLETTERS);
        let m = message(&[("From", "anna@example.org")], &["CATEGORY_UPDATES"]);
        assert_eq!(classify(&m), NOTIFICATIONS);
    }

    #[test]
    fn a_person_whose_name_contains_a_keyword_is_still_people() {
        let m = message(&[("From", "Alerta Jansen <alerta.jansen@example.org>")], &[]);
        assert_eq!(classify(&m), PEOPLE);
    }

    #[test]
    fn mail_from_a_bulk_mail_service_is_a_notification() {
        let m = message(
            &[("From", "Laptop Maker <maker@maker.example>"), ("Feedback-ID", "1:2:maker:ses")],
            &[],
        );
        assert_eq!(classify(&m), NOTIFICATIONS);
    }

    #[test]
    fn people_at_an_organisation_stay_people() {
        for from in [
            "Jan Bakker <j.bakker@university.example>",
            "Sinfonia <sinfonia@example.org>",
            "Maria <maria.teamleider@bedrijf.nl>",
            "Piet <piet@student.university.example>",
            "Eva Jansen <eva@studio-eva.example>",
            "Anna <anna@mail-anna.example>",
        ] {
            let m = message(&[("From", from)], &[]);
            assert_eq!(classify(&m), PEOPLE, "{from}");
        }
    }
}

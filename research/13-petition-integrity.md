# How the petition is verified

The [petition on this site](/petition/) asks the city and county to adopt the draft [joint moratorium resolution](/research/moratorium-resolution.pdf): an 18-month pause on data center zoning, permitting, and construction while both governments write ordinances. Here is how we verify each signature, what gets published, what stays private, and what the process can and cannot prove.

## Changes to the petition text

The petition's background paragraph was updated on December 18, 2026. It had said that neither the state, the county, nor the city had zoning rules for data centers. That stopped being true when the city signed two ordinances in October 2026. What signers are asking for, the 18-month moratorium from both governments, did not change. Signatures collected before that date were given to the earlier wording, which was:

> Right now, neither the State of Georgia, Sumter County, nor the City of Americus has zoning rules defining data centers or setting limits on how they operate. Without dedicated ordinances in place, any application that comes in has to be reviewed under general industrial rules written for other businesses.

## Counting rule

**No online signature is counted until the signer opens a link sent to the email address provided.**

## What happens to a signature

1. **The form is submitted.** Name, email, city, state, ZIP, and an optional comment. Nothing is counted at this point and no number on the site moves.
2. **An automated-abuse check runs.** The form uses Cloudflare Turnstile, and the result is validated on the server. A token rejected by Cloudflare is refused. If the check cannot run because no token reaches the server, the submission may be stored with an `unverified` flag for organizer review and is still subject to email confirmation. The site can be configured to refuse those submissions as well.
3. **A confirmation email goes out** containing a single-use link that expires in 24 hours. The link is stored only as a hash, so nobody with access to the database can use it to confirm a signature that isn't theirs.
4. **The signature is counted only when that link is opened.** The link works once. Opening it a second time does nothing.
5. **The published totals are recalculated** from confirmed signatures only.

A signature can be withdrawn at any time from a second link in that same email. A withdrawn signature disappears from every published total immediately.

## One person, one signature

Duplicate emails are blocked at the database level rather than only in app code: a unique constraint prevents the same address from being counted twice, even if two submissions arrive at the exact same moment. Addresses are normalized before checking, so `ann.lee+petition@gmail.com` and `annlee@gmail.com` resolve to the same inbox and count once.

Email addresses are stored for comparison as a keyed hash (HMAC-SHA256 using a server-only secret) instead of plain text, so a copy of the signature table alone does not expose who signed.

Repeated name-and-ZIP pairs are **flagged for a person to review rather than auto-rejected**, since two family members in the same house can share a last name and ZIP code.

## Rate limits

Submissions are limited per network and per mailbox. The limits allow for shared connections at libraries, schools, workplaces, churches and mobile carriers. A signer who reaches a limit is asked to wait or use the paper copy.

## What is recorded but not acted on

Each signature may carry review flags for a disposable email domain, repeated household name or completed hidden field. The first two are **recorded for review and do not automatically reject a signature**.

Signatures caught by the hidden-field check are recorded as rejected and never counted. Submissions that fail the Cloudflare check are refused before anything is stored at all.

## Signing on paper

Paper signatures are entered by a named organizer, marked as paper and reported separately from email-confirmed signatures because the two methods provide different evidence.

[the signed paper sheets](/research/petition-signatures-redacted.pdf) (PDF, 33 pages). 

## What is published and what is not

Published:

- Confirmed signatures broken out as **Sumter County residents**, **elsewhere in Georgia**, and **outside Georgia** (reported separately instead of rolled into one headline number).
- Paper signatures collected in person, on their own line.
- The number of submissions still waiting for someone to click their confirmation email.
- Name, town, and comment **only for signers who checked the box asking to be listed**. Your signature counts the same either way.

Never published, and never released:

- Email addresses.
- ZIP codes tied to individuals.
- IP addresses. Only a hashed network prefix (a /24 or /48, not the address) is stored at all.
- Internal review flags for any individual signature.

The full list with contact details is kept off the public site. Organizers can deliver it under controlled conditions to authorized recipients (the City Council or City Clerk, and the Board of Commissioners or County Clerk). The same combined list goes to both governments because this is one petition addressed to both boards.

## Audit snapshots

Periodically we record an **audit snapshot** logging the current totals, row count, and a SHA-256 hash of the confirmed signatures list, along with the previous snapshot's hash to form a chain. Anyone who saved an earlier snapshot can verify that the signature list has not been silently altered afterward. The public snapshot log is at [`/api/petition/moratorium/snapshots`](/api/petition/moratorium/snapshots).

## Limits of what this proves

Keep these limits in mind:

- **Email confirmation proves mailbox access, not ID.** It confirms someone controls the email address entered, without proving their legal name or home address. Someone with multiple email addresses could try signing twice, and location tiers rely on the ZIP code a signer enters.
- **This is an advocacy petition, not a formal legal filing.** If Georgia law or Americus zoning rules provide for a formal protest petition (which usually requires wet-ink signatures from nearby property owners of record), an online petition does not replace that process. Whether either local code includes that procedure is an open question; our [records guide](11-open-government.md) explains how to ask in writing.
- **Turnstile cannot block every bot.** It raises the cost of automated spam and works alongside email confirmation, rate limits, duplicate checks, and organizer review.
- **Mistakes can happen.** If you spot a questionable signature, or see your own name listed when you did not sign, email the organizers at contact@scc4t.com or reach out via the [contact page](/contact/) so we can remove it and update the counts publicly.

## Corrections

This page and the code it describes are versioned in the same repository. The page should be corrected whenever it no longer matches the system's behavior.

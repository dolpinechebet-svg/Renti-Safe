# RentiSafe API

This contract lists only handlers implemented under `app/api`. Base URL is the
same-origin application URL. JSON endpoints accept and return `application/json`
unless noted.

## `POST /api/auth`

**Purpose:** Sign in a staff member and set an HTTP-only `rentisafe_session`
cookie.

**Who may call:** Anyone with valid staff credentials.

**Request fields:** `identifier` (email), `password`.

**Success `200`:**

```json
{ "role": "agent", "redirect": "/agent" }
```

`role` is `agent` or `admin`; `redirect` is the corresponding staff page. The
response also sets the session cookie.

**Errors:** `400` invalid input (`{ "error": "..." }`); `401` credentials not
accepted (`{ "error": "..." }`); `503` Supabase or PostgreSQL is not configured
(`{ "error": "..." }`). No stable error codes are returned.

## `DELETE /api/auth`

**Purpose:** Clear the staff session cookie.

**Who may call:** Anyone; a session is not required.

**Request fields:** None.

**Success `200`:** `{ "ok": true }`.

## `POST /api/requests`

**Purpose:** Create a tenant verification request. The current flow simulates
payment; it does not collect money.

**Who may call:** Public.

**Request fields:** `tenant_phone`, `landlord_phone`, `town`, `package_type`
(`in_town` or `video_call`), `accepted_policies` (`"yes"`), and either
`listing_link` or `location_text`. Optional fields: `website` (honeypot) and
`turnstile_token` when Turnstile verification is configured.

**Success `201`:** `{ "trackingToken": "...", "fee": 500 }`. The fee depends on
the selected package.

**Errors:** `400` `INVALID_JSON`, `VALIDATION_ERROR`, or a plain
`{ "error": "..." }` for Turnstile failures; `429` `RATE_LIMITED`; `500`
`INTERNAL_ERROR` when saving fails. A Turnstile verification network/server
failure throws and is handled by Next.js as a server error. `503`
`SERVICE_UNAVAILABLE`. Coded errors use
`{ "error": { "code": "...", "message": "..." } }`; Turnstile errors use a
plain string-valued `error`.

## `POST /api/agent/start`

**Purpose:** Move an eligible paid request to `in_progress` and log a system
notification.

**Who may call:** Staff with an agent session whose active agent profile is in
the request's town.

**Request fields:** `request_id`.

**Success `200`:** `{ "ok": true }`.

**Errors:** `403` outside the agent's town (`{ "error": "..." }`); `409` the
request is unpaid, missing, or not startable (`{ "error": "..." }`); `503`
PostgreSQL is not configured (`{ "error": "..." }`). No stable error codes are
returned.

## `POST /api/reports`

**Purpose:** Submit the inspection report and create or reuse a pending scam
flag when the verdict is RED.

**Who may call:** An agent session assigned to the paid request. The request
must not already have a report. Evidence keys must belong to that agent and
exist in the private Supabase Storage bucket.

**Request fields:** `request_id`; `house_exists`, `is_vacant`,
`caretaker_id_match`, `kplc_match`, `water_bill_match`, and `duplicate_listing`
(each `"yes"` or `"no"`); `notes`; `photo_urls` (one or more storage keys);
optional `video_url` (storage key or empty string).

**Success `200`:** `{ "ok": true, "verdict": "GREEN" }` or
`{ "ok": true, "verdict": "RED" }`.

**Errors:** `400` `VALIDATION_ERROR` or `INVALID_EVIDENCE`; `403` `FORBIDDEN`;
`404` `NOT_FOUND`; `409` `CONFLICT` for an existing report; `500`
`INTERNAL_ERROR`; `503` `SERVICE_UNAVAILABLE`. These use the coded error shape
`{ "error": { "code": "...", "message": "..." } }`.

## `POST /api/admin`

**Purpose:** Perform an administrator action.

**Who may call:** A staff session with the `admin` role.

**Request fields:** `action` selects the operation:

- `assign`: `request_id`, `agent_id` (agent UUID or empty string to unassign).
- `add-agent`: `name`, `phone`, `town`; optional `active`.
- `update-agent`: `id` and any of `name`, `phone`, `town`, `active`.
- `update-flag`: `id` and any of `landlord_phone`, `reason`, `status`
  (`pending_review`, `published`, `disputed`, or `removed`).
- `save-rental`: `slug`, `title`, `description`, `town`, `area`,
  `property_type`, `bedrooms`, `rent_amount`, `deposit_amount`, `amenities`,
  `contact_phone`; optional `campus`, `status`.
- `rental-status`: `id`, `status` (`available` or `let`).

**Success `200`:** `{ "ok": true }`.

**Errors:** `400` invalid/unsupported action, validation failure, or caught
database/action error; `401` admin sign-in required; `404` assignment request
not found; `503` PostgreSQL not configured. Responses use
`{ "error": "..." }`; no stable error codes are returned.

## `POST /api/uploads/sign`

**Purpose:** Create a signed upload URL in the private
`verification-media` Supabase Storage bucket.

**Who may call:** A staff session with the `agent` role.

**Request fields:** `name`, `type` (JPEG, PNG, WebP, MP4, or QuickTime), and
`size` in bytes. Images are limited to 10 MB; videos to 50 MB.

**Success `200`:** `{ "key": "agent-id/file-id.jpg", "token": "..." }`.

**Errors:** `400` unsupported upload; `401` agent sign-in required; `413` file
over the size limit; `500` signed upload could not be prepared; `503` Supabase
Storage is unavailable. Responses use `{ "error": "..." }`; no stable error
codes are returned.

## `GET /api/media/[...key]?tracking={trackingToken}`

**Purpose:** Redirect to a short-lived signed URL for media attached to the
report identified by a request's tracking token.

**Who may call:** Anyone holding the tracking token for the request. This route
does not require a staff session.

**Request fields:** Catch-all media key in the path and `tracking` query
parameter.

**Success `302`:** Redirect to the signed Supabase Storage URL.

**Errors:** `404` media, request, or report not found; `503` media storage is
not configured. Error bodies are plain text, not JSON.

## `GET /api/public/stats`

**Purpose:** Return counts of requests, reports, published flags, and available
listings.

**Who may call:** Public.

**Request fields:** None.

**Success `200`:**

```json
{
  "verificationRequests": 0,
  "greenReports": 0,
  "redReports": 0,
  "publishedScamFlags": 0,
  "availableListings": 0
}
```

Values are queried from PostgreSQL; the example values above show the response
shape only.

**Errors:** `500` `INTERNAL_ERROR` or `503` `SERVICE_UNAVAILABLE`, using the
coded error shape.

## `POST /api/rental-inquiries`

**Purpose:** Record a viewing inquiry for an available listing and log a
notification.

**Who may call:** Public.

**Request fields:** `listing_id`, `name`, `phone`, `message`; optional
`website` honeypot field.

**Success `201`:** `{ "ok": true }`.

**Errors:** `400` invalid input or honeypot rejection; `409` listing is not
available; `429` rate limit; `500` database failure; `503` PostgreSQL not
configured. Responses use `{ "error": "..." }`; no stable error codes are
returned.

## `POST /api/scam-flags`

**Purpose:** Accept a public dispute against a scam-database entry. New scam
flags are created by agent reports, not this route.

**Who may call:** Public.

**Request fields:** `action` must be `"dispute"`; `flag_id`,
`submitter_name`, `submitter_phone`, `message`; optional `evidence_url`.

**Success `201`:** `{ "ok": true }`.

**Errors:** `400` invalid JSON or dispute fields; `405` unsupported action;
`429` rate limit; `500` submission failed; `503` PostgreSQL not configured.
Responses use `{ "error": "..." }`; no stable error codes are returned.

## `POST /api/chat`

**Purpose:** Return a chat response, perform a published-flag phone lookup when
a phone number is present, and log the exchange.

**Who may call:** Public.

**Request fields:** `message` (1-500 characters); optional `sessionId` (8-80
alphanumeric or hyphen characters).

**Success `200`:** `{ "reply": "...", "sessionId": "..." }`.

**Errors:** `400` invalid message; `429` rate limit; `502` external chat
provider failure or empty response; `503` PostgreSQL not configured. Responses
use `{ "error": "..." }`; no stable error codes are returned.

## `GET /api/whatsapp/webhook`

**Purpose:** Verify a WhatsApp webhook subscription.

**Who may call:** WhatsApp's webhook verification request, with the configured
verification token.

**Request fields:** Query parameters `hub.mode`, `hub.verify_token`, and
`hub.challenge`. `hub.mode` must be `subscribe`.

**Success `200`:** The `hub.challenge` value as plain text.

**Errors:** `403` verification failed as plain text.

## `POST /api/whatsapp/webhook`

**Purpose:** Parse an inbound WhatsApp-shaped text message and create a draft
verification request when it contains a landlord mobile number and location or
listing link.

**Who may call:** Public endpoint; the handler rate-limits requests but does
not verify a provider signature.

**Request fields:** A supported message may be supplied as
`entry[0].changes[0].value.messages[0].text.body` with sender
`entry[0].changes[0].value.messages[0].from`, or as a top-level `message`
string. The message text is limited to 2,000 characters.

**Success `200`:** `{ "received": true, "draftCreated": true,
"trackingToken": "..." }`, or an ignored/unparseable response with
`draftCreated: false` and a reply.

**Errors:** `429` rate limit; `500` intake could not be saved; `503` PostgreSQL
not configured. Responses use `{ "error": "..." }`; no stable error codes are
returned.

## Known gaps

- Error response formats are inconsistent. Stable error codes are only returned
  by request creation, report submission, and public stats.
- WhatsApp POST does not validate provider signatures and does not send an
  outbound WhatsApp reply.
- A tracking token grants access to request status and its associated report
  media; treat the tracking URL as private.
- The request form simulates payment; it does not charge a customer.
- The E2E suite currently covers public page rendering and public stats only; it
  does not exercise sign-in, agent reports, admin actions, uploads, disputes, or
  WhatsApp provider callbacks.

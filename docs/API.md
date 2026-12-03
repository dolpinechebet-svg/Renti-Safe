# RentiSafe API

Base URL: same-origin Next.js route handlers.

## Conventions

- JSON request and response bodies use `application/json`.
- Public reads do not return private tenant, agent, landlord, media, or dispute data.
- Authenticated staff use the HTTP-only `renti_safe_session` cookie.
- Roles are `admin` and `agent`.
- Validation failures and API failures use:

  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable explanation"
    }
  }
  ```

## Public

### `GET /api/public/stats`

Returns live, database-derived impact counts. Consumers must not invent or hardcode these values.

Response:

```json
{
  "verificationRequests": 0,
  "greenReports": 0,
  "redReports": 0,
  "publishedScamFlags": 0,
  "availableListings": 0
}
```

### `POST /api/requests`

Creates a tenant verification request.

```json
{
  "tenant_phone": "07XXXXXXXX",
  "landlord_phone": "07XXXXXXXX",
  "listing_link": "https://example.com/listing",
  "location_text": "Estate, Nairobi",
  "town": "Nairobi",
  "package_type": "in_town",
  "accepted_policies": "yes"
}
```

`listing_link` or `location_text` is required. `package_type` is `in_town` or `video_call`.

Response `201`:

```json
{
  "trackingToken": "tracking-token",
  "fee": 500
}
```

### `GET /status/[trackingToken]`

Public tracking page. It uses the tracking token to return status and report details only through server-side data access.

### `POST /api/scam-flags`

Submit a dispute:

```json
{
  "action": "dispute",
  "flag_id": "uuid",
  "submitter_name": "Disputant name",
  "submitter_phone": "07XXXXXXXX",
  "message": "The reason for disputing this entry.",
  "evidence_url": "https://example.com/evidence"
}
```

Response `201`: `{ "ok": true }`

### `POST /api/rental-inquiries`

Creates a viewing or rental inquiry.

```json
{
  "listing_id": "uuid",
  "name": "Tenant name",
  "phone": "07XXXXXXXX",
  "message": "I would like to arrange a viewing."
}
```

Response `201`: `{ "ok": true }`

### Chat and WhatsApp

- `POST /api/chat`
- `GET /api/whatsapp/webhook`
- `POST /api/whatsapp/webhook`

The WhatsApp endpoints are documented by the Meta Cloud API-shaped webhook payload. The webhook verify token is environment-configured.

## Authentication

### `POST /api/auth`

```json
{
  "identifier": "staff@example.com",
  "password": "password"
}
```

Response `200`:

```json
{
  "role": "agent",
  "redirect": "/agent"
}
```

The session is stored in an HTTP-only cookie. `DELETE /api/auth` signs out.

## Agent

Agent endpoints require an authenticated `agent` session.

### `POST /api/agent/start`

```json
{
  "request_id": "uuid"
}
```

Response: `{ "ok": true }`

### `POST /api/uploads/sign`

```json
{
  "name": "inspection.jpg",
  "type": "image/jpeg",
  "size": 102400
}
```

Response:

```json
{
  "key": "agent-user-id/file-id.jpg",
  "token": "signed-upload-token"
}
```

Photos are limited to 10 MB; videos are limited to 50 MB.

### `POST /api/reports`

```json
{
  "request_id": "uuid",
  "house_exists": "yes",
  "is_vacant": "yes",
  "caretaker_id_match": "yes",
  "kplc_match": "yes",
  "water_bill_match": "yes",
  "duplicate_listing": "no",
  "notes": "Inspection notes",
  "video_url": "",
  "photo_urls": ["agent-user-id/photo-id.jpg"]
}
```

The backend calculates `GREEN` or `RED` and the risk score. Response:

```json
{
  "ok": true,
  "verdict": "GREEN"
}
```

### `GET /api/media/[...key]`

Returns signed private inspection media to authorized staff only.

## Admin

Admin actions require an authenticated `admin` session and use `POST /api/admin` with an `action` field.

Supported actions:

- `assign`: assign or unassign a request
- `add-agent`: create an agent
- `update-agent`: update an agent
- `update-flag`: change a scam flag or publish status
- `save-rental`: create or update a rental listing
- `rental-status`: mark a rental available or let

All updates return:

```json
{
  "ok": true
}

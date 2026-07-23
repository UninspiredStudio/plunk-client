# @uninspired/plunk-client

A TypeScript client for the [Plunk API](https://docs.useplunk.com/api-reference/overview).

Automatically handles the conversion of response date strings to `Date` objects and provides typed access to the documented Plunk API endpoints.

## Requirements

- A runtime that supports `fetch`, `Buffer`, and async/await (Node.js >= 18, Bun, Deno, or the browser with a Buffer polyfill)

## Installation

```bash
npm install @uninspired/plunk-client
```

## Usage

### Initializing the client

```ts
import { PlunkApiClient } from "@uninspired/plunk-client";

const plunk = new PlunkClient({
  apiKey: process.env.PLUNK_SECRET_KEY!,
  // baseUrl defaults to https://next-api.useplunk.com
});
```

Use a **secret key** (`sk_*`) for all endpoints except `/v1/track`, which also accepts a **public key** (`pk_*`).

### Public API

#### Send a transactional email

You can provide attachments as JavaScript `File` objects (converted to base64 automatically) or as pre-built attachment objects.

```ts
const res = await plunk.sendEmail({
  to: "user@example.com",
  subject: "Hello",
  body: "<p>Hello, this is a test email.</p>",
  from: { name: "My App", email: "hello@example.com" },
  data: { firstName: "Jane" },
});
```

#### Track an event

```ts
const res = await plunk.trackEvent({
  email: "user@example.com",
  event: "signed_up",
  data: { plan: "pro" },
});
```

#### Verify an email address

```ts
const res = await plunk.verifyEmail({
  email: "user@example.com",
});
```

### Contacts

#### List contacts (cursor pagination)

```ts
const page = await plunk.listContacts({ limit: 100, search: "example.com" });

for (const contact of page.data) {
  console.log(contact.email, contact.createdAt);
}

if (page.hasMore && page.cursor) {
  const nextPage = await plunk.listContacts({ cursor: page.cursor });
}
```

#### Iterate all contacts

```ts
for await (const contact of plunk.iterateContacts({ search: "example.com" })) {
  console.log(contact.email);
}
```

#### Create or upsert a contact

```ts
interface ContactData {
  firstName: string;
  plan?: string;
}

const res = await plunk.createContact<ContactData>({
  email: "user@example.com",
  subscribed: true,
  data: { firstName: "John", plan: "pro" },
});

console.log(res._meta.isNew, res._meta.isUpdate);
```

#### Get, update, and delete a contact

```ts
const contact = await plunk.getContact<ContactData>("cnt_abc123");

const updated = await plunk.updateContact<ContactData>("cnt_abc123", {
  subscribed: false,
  data: { plan: "enterprise" },
});

await plunk.deleteContact("cnt_abc123");
```

### Templates

```ts
const templates = await plunk.listTemplates({ type: "TRANSACTIONAL" });

const template = await plunk.createTemplate({
  name: "Welcome",
  subject: "Welcome!",
  body: "<h1>Welcome {{firstName}}</h1>",
  type: "TRANSACTIONAL",
});
```

### Campaigns

```ts
const campaigns = await plunk.listCampaigns({ status: "DRAFT" });

const campaign = await plunk.createCampaign({
  name: "Monthly Newsletter",
  subject: "This month at Acme",
  body: "<h1>Updates</h1>",
  from: "news@example.com",
  audienceType: "ALL",
});

await plunk.sendCampaign(campaign.id);

// Or schedule for later
await plunk.sendCampaign(campaign.id, {
  scheduledFor: "2026-08-01T09:00:00.000Z",
});
```

### Segments

```ts
const segments = await plunk.listSegments();

const segment = await plunk.createSegment({
  name: "Premium Users",
  filters: {
    operator: "AND",
    conditions: [{ field: "data.plan", operator: "equals", value: "premium" }],
  },
  trackMembership: true,
});
```

## Error handling

API errors throw a `PlunkApiError` with structured details:

```ts
import { PlunkClient, PlunkApiError } from "@uninspired/plunk-client";

try {
  await plunk.getContact("invalid-id");
} catch (error) {
  if (error instanceof PlunkApiError) {
    console.error(error.code);        // e.g. "NOT_FOUND"
    console.error(error.statusCode);  // e.g. 404
    console.error(error.requestId);   // include when contacting support
    console.error(error.errors);      // field-level validation errors
    console.error(error.suggestion);  // helpful fix guidance
  }
}
```

## Features

### Typed contact data

Any method that deals with contact `data` fields accepts a generic type argument:

```ts
interface ContactData {
  firstName: string;
  plan?: string;
}

const contact = await plunk.getContact<ContactData>("cnt_abc123");
// contact.data is typed as ContactData
```

**Note:** Data is not validated at runtime; types are for compile-time safety only.

### Idempotency

`sendEmail` and `trackEvent` accept an optional `idempotencyKey` that is sent as the `Idempotency-Key` header:

```ts
await plunk.sendEmail({
  to: "user@example.com",
  subject: "Receipt",
  body: "<p>Thanks for your order.</p>",
  idempotencyKey: "order-1234-receipt",
});
```

## Migration from 0.0.x

Version 0.1.0 is a breaking rewrite for the new Plunk API:

- Base URL changed from `https://api.useplunk.com` to `https://next-api.useplunk.com`
- Constructor is now `new PlunkClient({ apiKey, baseUrl? })` instead of `new PlunkApiClient(baseUrl, apiKey)`
- Contact `data` is returned as an object (no longer a JSON string)
- Removed methods not in the new documented API: `getAllContacts`, `getNumberOfContacts`, `subscribeContact`, `unsubscribeContact`, `updateCampaign`, `deleteCampaign`
- Contact updates use `PATCH /contacts/:id` instead of `PUT /v1/contacts`
- Campaign send uses `POST /campaigns/:id/send` with `scheduledFor` instead of `live`/`delay` options

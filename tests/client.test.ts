import { describe, expect, test } from "bun:test";
import { PlunkApiError, PlunkClient } from "../src/index";
import { DEFAULT_BASE_URL } from "../src/types";
import {
  createClient,
  createTrackClient,
  expectDate,
  TEST_API_KEY,
  TEST_BASE_URL,
  TEST_FROM,
  uniqueEmail,
  uniqueName,
} from "./helpers";

const hasVerifiedSender = Boolean(TEST_FROM);

describe("PlunkClient integration", () => {
  const client = createClient();

  describe("constructor", () => {
    test("uses default base URL when not provided", async () => {
      const defaultClient = new PlunkClient({ apiKey: TEST_API_KEY });
      const result = await defaultClient.listContacts({ limit: 1 });

      expect(Array.isArray(result.data)).toBe(true);
    });

    test("uses custom base URL from env", () => {
      expect(TEST_BASE_URL).toBe(process.env.PLUNK_BASE_URL ?? DEFAULT_BASE_URL);
    });
  });

  describe("verifyEmail", () => {
    test("verifies an email address", async () => {
      const result = await client.verifyEmail({ email: "user@gmail.com" });

      expect(result.email).toBe("user@gmail.com");
      expect(typeof result.valid).toBe("boolean");
      expect(Array.isArray(result.reasons)).toBe(true);
      expect(result.reasons.length).toBeGreaterThan(0);
    });
  });

  describe("trackEvent", () => {
    test("tracks an event and parses timestamp", async () => {
      const trackClient = createTrackClient();
      const email = await uniqueEmail("track");
      const result = await trackClient.trackEvent({
        email,
        event: "client_test_event",
        data: { source: "integration-test" },
      });

      expect(result.contact).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
      expect(result.event).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
      expectDate(result.timestamp);
    });
  });

  describe("sendEmail", () => {
    test.skipIf(!hasVerifiedSender)(
      "sends a transactional email and parses timestamp",
      async () => {
        const to = await uniqueEmail("send");
        const result = await client.sendEmail({
          to,
          from: TEST_FROM,
          subject: `Integration test ${Date.now()}`,
          body: "<p>Plunk client integration test</p>",
        });

        expect(result.emails.length).toBeGreaterThan(0);
        expect(result.emails[0]?.contact.email).toBe(to);
        expectDate(result.timestamp);
      }
    );

    test.skipIf(!hasVerifiedSender)(
      "sends email with File attachment",
      async () => {
        const to = await uniqueEmail("attachment");
        const file = new File(["hello from integration test"], "test.txt", {
          type: "text/plain",
        });

        const result = await client.sendEmail({
          to,
          from: TEST_FROM,
          subject: `Attachment test ${Date.now()}`,
          body: "<p>See attachment</p>",
          attachments: [file],
        });

        expect(result.emails.length).toBeGreaterThan(0);
      }
    );

    test.skipIf(!hasVerifiedSender)(
      "rejects duplicate idempotency key",
      async () => {
        const to = await uniqueEmail("idempotency");
        const idempotencyKey = `integration-${Date.now()}`;
        const payload = {
          to,
          from: TEST_FROM!,
          subject: `Idempotency test ${Date.now()}`,
          body: "<p>Idempotency test</p>",
          idempotencyKey,
        };

        await client.sendEmail(payload);

        try {
          await client.sendEmail(payload);
          throw new Error("Expected duplicate idempotency key to throw");
        } catch (error) {
          expect(error).toBeInstanceOf(PlunkApiError);
          expect((error as PlunkApiError).statusCode).toBe(409);
        }
      }
    );
  });

  describe("contacts", () => {
    test("creates, reads, updates, lists, and deletes a contact", async () => {
      const email = await uniqueEmail("contact");
      const created = await client.createContact({
        email,
        subscribed: true,
        data: { firstName: "Integration", plan: "test" },
      });

      expect(created.email).toBe(email);
      expect(created.subscribed).toBe(true);
      expect(created.data).toEqual({ firstName: "Integration", plan: "test" });
      expect(created._meta.isNew || created._meta.isUpdate).toBe(true);
      expectDate(created.createdAt);
      expectDate(created.updatedAt);

      const fetched = await client.getContact(created.id);
      expect(fetched.id).toBe(created.id);
      expect(fetched.email).toBe(email);
      expectDate(fetched.createdAt);

      const updated = await client.updateContact(created.id, {
        subscribed: false,
        data: { plan: "updated" },
      });
      expect(updated.subscribed).toBe(false);
      expect(updated.data.plan).toBe("updated");
      expectDate(updated.updatedAt);

      const page = await client.listContacts({ search: email.split("@")[1] });
      expect(page.data.some((contact) => contact.id === created.id)).toBe(true);
      expect(page.data[0]).toBeDefined();
      expectDate(page.data[0]!.createdAt);

      await client.deleteContact(created.id);

      try {
        await client.getContact(created.id);
        throw new Error("Expected deleted contact to throw");
      } catch (error) {
        expect(error).toBeInstanceOf(PlunkApiError);
        expect((error as PlunkApiError).statusCode).toBe(404);
      }
    });

    test("iterateContacts yields contacts", async () => {
      const contacts = [];

      for await (const contact of client.iterateContacts({ limit: 1 })) {
        contacts.push(contact);
        if (contacts.length >= 2) break;
      }

      expect(contacts.length).toBeGreaterThan(0);
      expectDate(contacts[0]!.createdAt);
    });
  });

  describe("templates", () => {
    test("lists and creates templates", async () => {
      const listed = await client.listTemplates({ limit: 5 });
      expect(Array.isArray(listed.data)).toBe(true);
      if (listed.data[0]) {
        expectDate(listed.data[0].createdAt);
      }

      const created = await client.createTemplate({
        name: uniqueName("integration-template"),
        subject: "Integration template",
        body: "<h1>Hello {{firstName}}</h1>",
        type: "TRANSACTIONAL",
        from: TEST_FROM,
      });

      expect(created.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
      expect(created.type).toBe("TRANSACTIONAL");
      expectDate(created.createdAt);
    });
  });

  describe("campaigns", () => {
    test("lists campaigns", async () => {
      const listed = await client.listCampaigns({ limit: 5 });
      expect(Array.isArray(listed.data)).toBe(true);
      if (listed.data[0]) {
        expect(
          listed.data[0].scheduledFor === null ||
            listed.data[0].scheduledFor instanceof Date
        ).toBe(true);
      }
    });

    test.skipIf(!hasVerifiedSender)("creates a draft campaign", async () => {
      const created = await client.createCampaign({
        name: uniqueName("integration-campaign"),
        subject: "Integration campaign",
        body: "<h1>Campaign body</h1>",
        from: TEST_FROM!,
        audienceType: "ALL",
      });

      expect(created.id).toBeTruthy();
      expect(created.status).toBe("DRAFT");
      expect(created.scheduledFor).toBeNull();
    });
  });

  describe("segments", () => {
    test("lists and creates segments", async () => {
      const listed = await client.listSegments();
      expect(Array.isArray(listed)).toBe(true);

      const created = await client.createSegment({
        name: uniqueName("integration-segment"),
        type: "DYNAMIC",
        condition: {
          logic: "AND",
          groups: [
            {
              filters: [
                { field: "data.plan", operator: "equals", value: "test" },
              ],
            },
          ],
        },
        trackMembership: false,
      });

      expect(created.id).toBeTruthy();
      expect(created.name).toContain("integration-segment");
      expect(typeof created.memberCount).toBe("number");
    });
  });

  describe("errors", () => {
    test("throws PlunkApiError for missing contact", async () => {
      try {
        await client.getContact("cnt_nonexistent_integration_test");
        throw new Error("Expected getContact to throw");
      } catch (error) {
        expect(error).toBeInstanceOf(PlunkApiError);
        const apiError = error as PlunkApiError;
        expect(apiError.statusCode).toBe(404);
        expect(apiError.code).toBeTruthy();
      }
    });
  });
});

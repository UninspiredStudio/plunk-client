import { afterAll, describe, expect, test } from "bun:test";
import {
  client,
  env,
  expectUuid,
  testEventName,
  trackClient,
  type TestContactData,
  uniqueTestEmail,
} from "./helpers";

describe("PlunkApiClient integration", () => {
  const contactEmail = uniqueTestEmail();
  const runId = String(Date.now());
  let contactId: string;
  let campaignId: string;

  test("trackEvent records an event for a contact", async () => {
    const res = await trackClient.trackEvent<TestContactData>({
      event: testEventName,
      email: env.testEmail,
      subscribed: true,
      data: {
        source: "plunk-api-client",
        runId,
      },
    });

    expect(res.success).toBe(true);
    expectUuid(res.contact);
    expect(res.event).toBeString();
    expect(res.timestamp).toBeString();
  });

  test("sendEmail sends a transactional email", async () => {
    const attachment = new File(["integration test"], "test.txt", {
      type: "text/plain",
    });

    const res = await client.sendEmail({
      to: env.testEmail,
      subject: "Plunk API client integration test",
      body: "This email was sent by the plunk-api-client test suite.",
      subscribed: true,
      from: env.testFrom,
      attachments: [attachment],
    });

    expect(res.success).toBe(true);
    expect(res.emails.length).toBeGreaterThan(0);
    expect(res.emails[0]?.contact.email).toBe(env.testEmail);
    expect(res.timestamp).toBeString();
  });

  test("createContact creates a new contact", async () => {
    const res = await client.createContact<TestContactData>({
      email: contactEmail,
      subscribed: true,
      data: {
        source: "plunk-api-client",
        runId,
      },
    });

    expect(res.success).toBe(true);
    expect(res.email).toBe(contactEmail);
    expect(res.subscribed).toBe(true);
    expect(res.data.source).toBe("plunk-api-client");
    expect(res.data.runId).toBe(runId);
    contactId = res.id;
  });

  test("getContactById returns the created contact", async () => {
    const res = await client.getContactById<TestContactData>(contactId);

    expect(res.id).toBe(contactId);
    expect(res.email).toBe(contactEmail);
    expect(res.subscribed).toBe(true);
    expect(res.data.source).toBe("plunk-api-client");
    expect(res.data.runId).toBe(runId);
  });

  test("getAllContacts includes the created contact", async () => {
    const contacts = await client.getAllContacts<TestContactData>();
    const match = contacts.find((contact) => contact.id === contactId);

    expect(match).toBeDefined();
    expect(match?.email).toBe(contactEmail);
    expect(match?.data.runId).toBe(runId);
  });

  test("getNumberOfContacts returns a non-negative count", async () => {
    const res = await client.getNumberOfContacts();

    expect(res.count).toBeGreaterThanOrEqual(1);
  });

  test("updateContact updates contact data", async () => {
    const res = await client.updateContact<TestContactData>({
      id: contactId,
      subscribed: true,
      data: {
        source: "plunk-api-client",
        runId: `${runId}-updated`,
      },
    });

    expect(res.success).toBe(true);
    expect(res.id).toBe(contactId);
    expect(res.data.runId).toBe(`${runId}-updated`);
  });

  test("subscribeContact subscribes by id", async () => {
    await client.unsubscribeContact({ id: contactId });

    const res = await client.subscribeContact({ id: contactId });

    expect(res.success).toBe(true);
    expect(res.contact).toBe(contactId);
    expect(res.subscribed).toBe(true);
  });

  test("subscribeContact subscribes by email", async () => {
    await client.unsubscribeContact({ email: contactEmail });

    const res = await client.subscribeContact({ email: contactEmail });

    expect(res.success).toBe(true);
    expect(res.contact).toBe(contactId);
    expect(res.subscribed).toBe(true);
  });

  test("unsubscribeContact unsubscribes by id", async () => {
    const res = await client.unsubscribeContact({ id: contactId });

    expect(res.success).toBe(true);
    expect(res.contact).toBe(contactId);
    expect(res.subscribed).toBe(false);

    await client.subscribeContact({ id: contactId });
  });

  test("unsubscribeContact unsubscribes by email", async () => {
    const res = await client.unsubscribeContact({ email: contactEmail });

    expect(res.success).toBe(true);
    expect(res.contact).toBe(contactId);
    expect(res.subscribed).toBe(false);

    await client.subscribeContact({ email: contactEmail });
  });

  test("createCampaign creates a draft campaign", async () => {
    const res = await client.createCampaign({
      subject: "Plunk API client integration test",
      body: "Campaign body from the plunk-api-client test suite.",
      recipients: [env.testEmail],
      style: "PLUNK",
    });

    expect(res.id).toBeString();
    expect(res.subject).toBe("Plunk API client integration test");
    expect(res.status).toBe("DRAFT");
    campaignId = res.id;
  });

  test("updateCampaign updates campaign content", async () => {
    const res = await client.updateCampaign(campaignId, {
      subject: "Plunk API client integration test (updated)",
      body: "Updated campaign body from the plunk-api-client test suite.",
      recipients: [env.testEmail],
      style: "HTML",
    });

    expect(res.id).toBe(campaignId);
    expect(res.subject).toBe("Plunk API client integration test (updated)");
  });

  test("deleteCampaign removes the campaign", async () => {
    const res = await client.deleteCampaign(campaignId);

    expect(res.id).toBe(campaignId);
    campaignId = "";
  });

  test("sendCampaign schedules a campaign without going live", async () => {
    const campaign = await client.createCampaign({
      subject: "Plunk API client send integration test",
      body: "Send test campaign body.",
      recipients: [env.testEmail],
      style: "PLUNK",
    });

    await expect(
      client.sendCampaign(campaign.id, { live: false, delay: 0 })
    ).resolves.toBeUndefined();
  });

  afterAll(async () => {
    if (contactId) {
      await client.deleteContact({ id: contactId });
    }
    if (campaignId) {
      try {
        await client.deleteCampaign(campaignId);
      } catch {
        // Campaign may already be deleted by the test suite.
      }
    }
  });
});

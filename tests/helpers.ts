import { expect } from "bun:test";
import { PlunkClient } from "../src/index";
import { DEFAULT_BASE_URL } from "../src/types";

function requireEnv(name: string): string {
  const value = Bun.env[name];
  if (!value) {
    throw new Error(
      `Missing required env var ${name}. Copy .env.example to .env and set your credentials.`
    );
  }
  return value;
}

export const TEST_API_KEY = requireEnv("PLUNK_SECRET_KEY");
export const TEST_PUBLIC_KEY = Bun.env.PLUNK_PUBLIC_KEY;
export const TEST_BASE_URL = Bun.env.PLUNK_BASE_URL ?? DEFAULT_BASE_URL;
export const TEST_FROM = Bun.env.PLUNK_TEST_FROM;

let resolvedTestEmail = Bun.env.PLUNK_TEST_EMAIL;

export function getTestPublicKey(): string {
  if (!TEST_PUBLIC_KEY) {
    throw new Error(
      "Missing PLUNK_PUBLIC_KEY in .env. /v1/track requires a public key (pk_*)."
    );
  }
  return TEST_PUBLIC_KEY;
}

export function createClient(baseUrl = TEST_BASE_URL) {
  return new PlunkClient({
    apiKey: TEST_API_KEY,
    publicApiKey: TEST_PUBLIC_KEY ?? TEST_API_KEY,
    baseUrl,
  });
}

export function createTrackClient(baseUrl = TEST_BASE_URL) {
  return new PlunkClient({
    apiKey: getTestPublicKey(),
    publicApiKey: getTestPublicKey(),
    baseUrl,
  });
}

export async function getTestEmail(): Promise<string> {
  if (resolvedTestEmail) {
    return resolvedTestEmail;
  }

  const page = await createClient().listContacts({ limit: 1 });
  const email = page.data[0]?.email;
  if (!email) {
    throw new Error(
      "Set PLUNK_TEST_EMAIL in .env or create at least one contact in your Plunk project."
    );
  }

  resolvedTestEmail = email;
  return resolvedTestEmail;
}

export async function uniqueEmail(prefix = "client-test") {
  const baseEmail = await getTestEmail();
  const [local, domain] = baseEmail.split("@");
  if (!local || !domain) {
    throw new Error("Test email must be a valid email address");
  }

  return `${local}+${prefix}-${Date.now()}@${domain}`;
}

export function uniqueName(prefix: string) {
  return `${prefix}-${Date.now()}`;
}

export function expectDate(value: Date) {
  expect(value).toBeInstanceOf(Date);
  expect(value.getTime()).not.toBeNaN();
}

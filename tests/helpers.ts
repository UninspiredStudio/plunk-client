import PlunkApiClient from "../src/index";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env and fill in your Plunk credentials.`
    );
  }
  return value;
}

export const env = {
  baseUrl: requireEnv("PLUNK_BASE_URL"),
  secretKey: requireEnv("PLUNK_SECRET_KEY"),
  publicKey: process.env.PLUNK_PUBLIC_KEY,
  testEmail: requireEnv("PLUNK_TEST_EMAIL"),
  testFrom: requireEnv("PLUNK_TEST_FROM"),
};

export const client = new PlunkApiClient(env.baseUrl, env.secretKey);

export const trackClient = new PlunkApiClient(
  env.baseUrl,
  env.publicKey ?? env.secretKey
);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function expectUuid(value: string) {
  if (!UUID_RE.test(value)) {
    throw new Error(`Expected UUID, received: ${value}`);
  }
}

/** Unique inbox address for contact CRUD tests (plus-addressing). */
export function uniqueTestEmail(): string {
  const [local, domain] = env.testEmail.split("@");
  if (!local || !domain) {
    throw new Error("PLUNK_TEST_EMAIL must be a valid email address");
  }
  return `${local}+client-test-${Date.now()}@${domain}`;
}

export const testEventName = `client_test_event_${Date.now()}`;

export interface TestContactData extends Record<string, string> {
  source: string;
  runId: string;
}

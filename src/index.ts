import { PlunkApiError } from "./errors";
import type {
  Attachment,
  AttachmentInput,
  Campaign,
  CampaignParsed,
  Contact,
  ContactData,
  ContactParsed,
  ContactUpsertRes,
  ContactUpsertResParsed,
  CreateCampaignReq,
  CreateContactReq,
  CreateSegmentReq,
  CreateTemplateReq,
  CursorPage,
  ListCampaignsParams,
  ListCampaignsRes,
  ListCampaignsResParsed,
  ListContactsParams,
  ListTemplatesParams,
  ListTemplatesRes,
  ListTemplatesResParsed,
  PlunkClientOptions,
  PublicEnvelope,
  Segment,
  SendCampaignReq,
  SendEmailReq,
  SendEmailRes,
  SendEmailResParsed,
  Template,
  TemplateParsed,
  TrackEventReq,
  TrackEventRes,
  TrackEventResParsed,
  UpdateContactReq,
  VerifyEmailReq,
  VerifyEmailRes,
} from "./types";
import { DEFAULT_BASE_URL as DEFAULT_BASE_URL_VALUE } from "./types";

export { PlunkApiError } from "./errors";
export type * from "./types";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface FetchOptions {
  idempotencyKey?: string;
  query?: Record<string, string | number | boolean | undefined>;
}

export class PlunkClient {
  readonly #baseUrl: string;
  readonly #apiKey: string;
  readonly #publicApiKey: string;

  constructor(options: PlunkClientOptions) {
    this.#baseUrl = options.baseUrl ?? DEFAULT_BASE_URL_VALUE;
    this.#apiKey = options.apiKey;
    this.#publicApiKey = options.publicApiKey ?? options.apiKey;
  }

  #parseDate = (value: string, field: string): Date => {
    const parsed = Date.parse(value);
    if (isNaN(parsed)) {
      throw new Error(`${field} could not be parsed`);
    }
    return new Date(parsed);
  };

  #parseNullableDate = (value: string | null | undefined): Date | null => {
    if (value == null) return null;
    return this.#parseDate(value, "scheduledFor");
  };

  #parseContact = <Data extends ContactData>(
    contact: Contact<Data>
  ): ContactParsed<Data> => ({
    ...contact,
    createdAt: this.#parseDate(contact.createdAt, "createdAt"),
    updatedAt: this.#parseDate(contact.updatedAt, "updatedAt"),
  });

  #parseContactUpsert = <Data extends ContactData>(
    contact: ContactUpsertRes<Data>
  ): ContactUpsertResParsed<Data> => ({
    ...this.#parseContact(contact),
    _meta: contact._meta,
  });

  #parseTemplate = (template: Template): TemplateParsed => ({
    ...template,
    createdAt: this.#parseDate(template.createdAt, "createdAt"),
  });

  #parseCampaign = (campaign: Campaign): CampaignParsed => ({
    ...campaign,
    scheduledFor: this.#parseNullableDate(campaign.scheduledFor),
  });

  #fetchWithApiKey = async <Response>(
    apiKey: string,
    endpoint: string,
    method: HttpMethod,
    body?: unknown,
    options?: FetchOptions
  ): Promise<Response> => {
    const headers = new Headers();
    headers.set("Authorization", `Bearer ${apiKey}`);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (options?.idempotencyKey) {
      headers.set("Idempotency-Key", options.idempotencyKey);
    }

    const res = await fetch(
      new URL(`${endpoint}${this.#buildQuery(options?.query)}`, this.#baseUrl),
      {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }
    );

    if (res.status === 204) {
      return undefined as Response;
    }

    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as unknown) : undefined;

    if (!res.ok) {
      throw PlunkApiError.fromResponse(parsed, res.status);
    }

    return parsed as Response;
  };

  #buildQuery = (
    query?: Record<string, string | number | boolean | undefined>
  ): string => {
    if (!query) return "";
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        params.set(key, String(value));
      }
    }
    const serialized = params.toString();
    return serialized ? `?${serialized}` : "";
  };

  #fetch = async <Response>(
    endpoint: string,
    method: HttpMethod,
    body?: unknown,
    options?: FetchOptions
  ): Promise<Response> => {
    return this.#fetchWithApiKey<Response>(
      this.#apiKey,
      endpoint,
      method,
      body,
      options
    );
  };

  #fetchPublic = async <Data>(
    endpoint: string,
    method: HttpMethod,
    body?: unknown,
    options?: FetchOptions & { apiKey?: string }
  ): Promise<Data> => {
    const envelope = await this.#fetchWithApiKey<PublicEnvelope<Data>>(
      options?.apiKey ?? this.#apiKey,
      endpoint,
      method,
      body,
      options
    );
    return envelope.data;
  };

  #fileToBase64 = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    return Buffer.from(buffer).toString("base64");
  };

  #parseAttachments = async (
    attachments: AttachmentInput[]
  ): Promise<Attachment[]> => {
    const parsed: Attachment[] = [];

    for (const attachment of attachments) {
      if (attachment instanceof File) {
        parsed.push({
          filename: attachment.name,
          content: await this.#fileToBase64(attachment),
          contentType: attachment.type || "application/octet-stream",
        });
      } else {
        parsed.push(attachment);
      }
    }

    return parsed;
  };

  // --- Public API ---

  sendEmail = async <Data extends ContactData = ContactData>(
    req: SendEmailReq<Data>
  ): Promise<SendEmailResParsed> => {
    const { idempotencyKey, attachments, ...body } = req;
    const data = await this.#fetchPublic<SendEmailRes>("/v1/send", "POST", {
      ...body,
      attachments: attachments
        ? await this.#parseAttachments(attachments)
        : undefined,
    }, { idempotencyKey });

    return {
      ...data,
      timestamp: this.#parseDate(data.timestamp, "timestamp"),
    };
  };

  trackEvent = async <Data extends ContactData = ContactData>(
    req: TrackEventReq<Data>
  ): Promise<TrackEventResParsed> => {
    const { idempotencyKey, ...body } = req;
    const data = await this.#fetchPublic<TrackEventRes>(
      "/v1/track",
      "POST",
      body,
      { idempotencyKey, apiKey: this.#publicApiKey }
    );

    return {
      ...data,
      timestamp: this.#parseDate(data.timestamp, "timestamp"),
    };
  };

  verifyEmail = async (req: VerifyEmailReq): Promise<VerifyEmailRes> => {
    return this.#fetchPublic<VerifyEmailRes>("/v1/verify", "POST", req);
  };

  // --- Contacts ---

  listContacts = async <Data extends ContactData = ContactData>(
    params?: ListContactsParams
  ): Promise<CursorPage<ContactParsed<Data>>> => {
    const page = await this.#fetch<CursorPage<Contact<Data>>>(
      "/contacts",
      "GET",
      undefined,
      { query: params as Record<string, string | number | boolean | undefined> }
    );

    return {
      ...page,
      data: page.data.map((contact) => this.#parseContact(contact)),
    };
  };

  iterateContacts = async function* <Data extends ContactData = ContactData>(
    this: PlunkClient,
    params?: Omit<ListContactsParams, "cursor">
  ): AsyncGenerator<ContactParsed<Data>> {
    let cursor: string | undefined;

    do {
      const page = await this.listContacts<Data>({ ...params, cursor });
      for (const contact of page.data) {
        yield contact;
      }
      cursor = page.hasMore && page.cursor ? page.cursor : undefined;
    } while (cursor);
  };

  createContact = async <Data extends ContactData = ContactData>(
    req: CreateContactReq<Data>
  ): Promise<ContactUpsertResParsed<Data>> => {
    const contact = await this.#fetch<ContactUpsertRes<Data>>(
      "/contacts",
      "POST",
      req
    );
    return this.#parseContactUpsert(contact);
  };

  getContact = async <Data extends ContactData = ContactData>(
    id: string
  ): Promise<ContactParsed<Data>> => {
    const contact = await this.#fetch<Contact<Data>>(
      `/contacts/${id}`,
      "GET"
    );
    return this.#parseContact(contact);
  };

  updateContact = async <Data extends ContactData = ContactData>(
    id: string,
    req: UpdateContactReq<Data>
  ): Promise<ContactParsed<Data>> => {
    const contact = await this.#fetch<Contact<Data>>(
      `/contacts/${id}`,
      "PATCH",
      req
    );
    return this.#parseContact(contact);
  };

  deleteContact = async (id: string): Promise<void> => {
    await this.#fetch<void>(`/contacts/${id}`, "DELETE");
  };

  // --- Templates ---

  listTemplates = async (
    params?: ListTemplatesParams
  ): Promise<ListTemplatesResParsed> => {
    const page = await this.#fetch<ListTemplatesRes>(
      "/templates",
      "GET",
      undefined,
      { query: params as Record<string, string | number | boolean | undefined> }
    );

    return {
      ...page,
      data: page.data.map((template) => this.#parseTemplate(template)),
    };
  };

  createTemplate = async (
    req: CreateTemplateReq
  ): Promise<TemplateParsed> => {
    const template = await this.#fetch<Template>("/templates", "POST", req);
    return this.#parseTemplate(template);
  };

  // --- Campaigns ---

  listCampaigns = async (
    params?: ListCampaignsParams
  ): Promise<ListCampaignsResParsed> => {
    const page = await this.#fetch<ListCampaignsRes>(
      "/campaigns",
      "GET",
      undefined,
      { query: params as Record<string, string | number | boolean | undefined> }
    );

    return {
      ...page,
      data: page.data.map((campaign) => this.#parseCampaign(campaign)),
    };
  };

  createCampaign = async (
    req: CreateCampaignReq
  ): Promise<CampaignParsed> => {
    const campaign = await this.#fetchPublic<Campaign>(
      "/campaigns",
      "POST",
      req
    );
    return this.#parseCampaign(campaign);
  };

  sendCampaign = async (
    id: string,
    req?: SendCampaignReq
  ): Promise<void> => {
    await this.#fetch<void>(`/campaigns/${id}/send`, "POST", req ?? {});
  };

  // --- Segments ---

  listSegments = async (): Promise<Segment[]> => {
    return this.#fetch<Segment[]>("/segments", "GET");
  };

  createSegment = async (req: CreateSegmentReq): Promise<Segment> => {
    return this.#fetch<Segment>("/segments", "POST", req);
  };
}

/** @deprecated Use `PlunkClient` instead. */
export const PlunkApiClient = PlunkClient;

export default PlunkClient;

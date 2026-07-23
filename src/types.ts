export const DEFAULT_BASE_URL = "https://next-api.useplunk.com";

export interface PlunkClientOptions {
  apiKey: string;
  /** Used for `/v1/track` when the API requires a public key (`pk_*`). */
  publicApiKey?: string;
  baseUrl?: string;
}

export interface PublicEnvelope<T> {
  success: boolean;
  data: T;
}

export interface CursorPage<T> {
  data: T[];
  cursor: string | null;
  hasMore: boolean;
  total: number;
}

export interface PageBasedList<T> {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// --- Shared primitives ---

export interface RecipientWithName {
  name?: string;
  email: string;
}

export type Recipient =
  | string
  | RecipientWithName
  | Array<string | RecipientWithName>;

export interface SenderWithName {
  name?: string;
  email: string;
}

export type Sender = string | SenderWithName;

export interface Attachment {
  filename: string;
  content: string;
  contentType: string;
  contentId?: string;
  disposition?: "attachment" | "inline";
}

export type AttachmentInput = File | Attachment;

export interface PersistentDataValue {
  value: unknown;
  persistent: false;
}

export type DataFieldValue = unknown | PersistentDataValue | null;

export type ContactData = Record<string, DataFieldValue>;

// --- Resources ---

export interface Contact<Data extends ContactData = ContactData> {
  id: string;
  email: string;
  subscribed: boolean;
  data: Data;
  createdAt: string;
  updatedAt: string;
}

export interface ContactParsed<Data extends ContactData = ContactData>
  extends Omit<Contact<Data>, "createdAt" | "updatedAt"> {
  createdAt: Date;
  updatedAt: Date;
}

export interface ContactUpsertMeta {
  isNew: boolean;
  isUpdate: boolean;
}

export interface ContactUpsertRes<Data extends ContactData = ContactData>
  extends Contact<Data> {
  _meta: ContactUpsertMeta;
}

export interface ContactUpsertResParsed<Data extends ContactData = ContactData>
  extends ContactParsed<Data> {
  _meta: ContactUpsertMeta;
}

export type TemplateType = "TRANSACTIONAL" | "MARKETING";

export interface Template {
  id: string;
  name: string;
  subject: string;
  body: string;
  type: TemplateType;
  createdAt: string;
}

export interface TemplateParsed extends Omit<Template, "createdAt"> {
  createdAt: Date;
}

export type CampaignAudienceType = "ALL" | "SEGMENT" | "FILTERED";
export type CampaignStatus = "DRAFT" | "SCHEDULED" | "SENDING" | "SENT";

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  status: CampaignStatus;
  audienceType: CampaignAudienceType;
  scheduledFor: string | null;
}

export interface CampaignParsed extends Omit<Campaign, "scheduledFor"> {
  scheduledFor: Date | null;
}

export type SegmentType = "DYNAMIC" | "STATIC";

export interface Segment {
  id: string;
  name: string;
  type?: SegmentType;
  condition?: Record<string, unknown>;
  trackMembership: boolean;
  memberCount: number;
}

// --- Public API: /v1/send ---

export interface SendEmailReq<Data extends ContactData = ContactData> {
  to: Recipient;
  subject?: string;
  body?: string;
  template?: string;
  from?: Sender;
  /** @deprecated Prefer `from: { name, email }` */
  name?: string;
  subscribed?: boolean;
  data?: Data;
  headers?: Record<string, string>;
  reply?: string;
  attachments?: AttachmentInput[];
  idempotencyKey?: string;
}

export interface SendEmailContactRef {
  id: string;
  email: string;
}

export interface SendEmailResult {
  contact: SendEmailContactRef;
  email: string;
}

export interface SendEmailRes {
  emails: SendEmailResult[];
  timestamp: string;
}

export interface SendEmailResParsed extends Omit<SendEmailRes, "timestamp"> {
  timestamp: Date;
}

// --- Public API: /v1/track ---

export interface TrackEventReq<Data extends ContactData = ContactData> {
  email: string;
  event: string;
  subscribed?: boolean;
  data?: Data;
  idempotencyKey?: string;
}

export interface TrackEventRes {
  contact: string;
  event: string;
  timestamp: string;
}

export interface TrackEventResParsed extends Omit<TrackEventRes, "timestamp"> {
  timestamp: Date;
}

// --- Public API: /v1/verify ---

export interface VerifyEmailReq {
  email: string;
}

export interface VerifyEmailRes {
  email: string;
  valid: boolean;
  isDisposable: boolean;
  isAlias: boolean;
  isTypo: boolean;
  isPlusAddressed: boolean;
  isPersonalEmail: boolean;
  domainExists: boolean;
  hasWebsite: boolean;
  hasMxRecords: boolean;
  suggestedEmail?: string | null;
  reasons: string[];
}

// --- Contacts ---

export interface ListContactsParams {
  limit?: number;
  cursor?: string;
  search?: string;
}

export interface CreateContactReq<Data extends ContactData = ContactData> {
  email: string;
  subscribed?: boolean;
  data?: Data;
}

export interface UpdateContactReq<Data extends ContactData = ContactData> {
  email?: string;
  subscribed?: boolean;
  data?: Data;
}

// --- Templates ---

export interface ListTemplatesParams {
  limit?: number;
  cursor?: string;
  type?: TemplateType;
  search?: string;
}

export interface ListTemplatesRes {
  data: Template[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListTemplatesResParsed
  extends Omit<ListTemplatesRes, "data"> {
  data: TemplateParsed[];
}

export interface CreateTemplateReq {
  name: string;
  subject: string;
  body: string;
  type: TemplateType;
  from?: string;
}

// --- Campaigns ---

export interface ListCampaignsParams {
  limit?: number;
  cursor?: string;
  status?: CampaignStatus;
}

export interface ListCampaignsRes {
  data: Campaign[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ListCampaignsResParsed
  extends Omit<ListCampaignsRes, "data"> {
  data: CampaignParsed[];
}

export interface CreateCampaignReq {
  name: string;
  description?: string;
  subject: string;
  body: string;
  from: string;
  fromName?: string;
  replyTo?: string;
  audienceType: CampaignAudienceType;
  segmentId?: string;
  audienceFilter?: Record<string, unknown>;
}

export interface SendCampaignReq {
  scheduledFor?: string | null;
}

// --- Segments ---

export interface CreateSegmentReq {
  name: string;
  type: SegmentType;
  condition?: Record<string, unknown>;
  trackMembership?: boolean;
}

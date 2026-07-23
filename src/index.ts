import type {
  Attachment,
  CampaignStyle,
  CampaignStyleApi,
  CreateCampaignPayload,
  CreateCampaignReq,
  CreateCampaignRes,
  CreateContactReq,
  CreateContactRes,
  CreateContactResParsed,
  DeleteCampaignReq,
  DeleteCampaignRes,
  DeleteContactReq,
  DeleteContactRes,
  DeleteContactResParsed,
  GetAllContactsRes,
  GetAllContactsResParsed,
  GetContactByIdRes,
  GetContactByIdResParsed,
  GetNumberOfContactsRes,
  SendCampaignReq,
  SendCampaignRes,
  SendEmailReq,
  SendEmailReqParsed,
  SendEmailRes,
  SubscribeContactReq,
  SubscribeContactRes,
  TrackEventReq,
  TrackEventRes,
  UnsubscribeContactReq,
  UnsubscribeContactRes,
  UpdateCampaignPayload,
  UpdateCampaignReq,
  UpdateCampaignRes,
  UpdateContactReq,
  UpdateContactRes,
  UpdateContactResParsed,
} from "./types";

export class PlunkApiClient {
  #baseUrl: string;
  #apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.#baseUrl = baseUrl;
    this.#apiKey = apiKey;
  }

  #fetch = async <Response, Body = unknown>(
    endpoint: string,
    method: "GET" | "POST" | "PUT" | "DELETE",
    body?: Body
  ) => {
    const headers = new Headers();
    headers.set("Authorization", `Bearer ${this.#apiKey}`);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(new URL(endpoint, this.#baseUrl), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`${res.status} ${res.statusText}: ${text}`);
    }
    if (!text) {
      return undefined as Response;
    }
    if (res.headers.get("Content-Type")?.startsWith("application/json")) {
      return JSON.parse(text) as Response;
    }
    return text as Response;
  };

  #fileToBase64 = async (file: File) => {
    return file
      .arrayBuffer()
      .then((buffer) => Buffer.from(buffer).toString("base64"));
  };

  #parseAttachments = async (files: File[]) => {
    const attachments: Attachment[] = [];

    for (const file of files) {
      attachments.push({
        filename: file.name,
        content: await this.#fileToBase64(file),
        contentType: file.type,
      });
    }

    return attachments;
  };

  #mapCampaignStyle = (style?: CampaignStyle): CampaignStyleApi => {
    if (!style || style === "PLUNK") {
      return "SANS";
    }
    return style;
  };

  #toCreateCampaignPayload = (req: CreateCampaignReq): CreateCampaignPayload => ({
    ...req,
    style: this.#mapCampaignStyle(req.style),
  });

  #toUpdateCampaignPayload = (
    id: UpdateCampaignReq["id"],
    body: Omit<UpdateCampaignReq, "id">
  ): UpdateCampaignPayload => ({
    id,
    ...body,
    style: this.#mapCampaignStyle(body.style),
  });

  trackEvent = async <Data extends Record<string, string>>(
    req: TrackEventReq<Data>
  ): Promise<TrackEventRes> => {
    return this.#fetch<TrackEventRes, TrackEventReq<Data>>(
      "/v1/track",
      "POST",
      req
    );
  };

  sendEmail = async (req: SendEmailReq): Promise<SendEmailRes> => {
    return this.#fetch<SendEmailRes, SendEmailReqParsed>("/v1/send", "POST", {
      ...req,
      attachments: req.attachments
        ? await this.#parseAttachments(req.attachments)
        : undefined,
    });
  };

  sendCampaign = async (
    id: SendCampaignReq["id"],
    options?: Omit<SendCampaignReq, "id">
  ): Promise<void> => {
    await this.#fetch<SendCampaignRes, SendCampaignReq>(
      "/v1/campaigns/send",
      "POST",
      {
        id,
        live: options?.live ?? false,
        delay: options?.delay ?? 0,
      }
    );
  };

  createCampaign = async (
    req: CreateCampaignReq
  ): Promise<CreateCampaignRes> => {
    return this.#fetch<CreateCampaignRes, CreateCampaignPayload>(
      "/v1/campaigns",
      "POST",
      this.#toCreateCampaignPayload(req)
    );
  };

  updateCampaign = async (
    id: UpdateCampaignReq["id"],
    body: Omit<UpdateCampaignReq, "id">
  ): Promise<UpdateCampaignRes> => {
    return this.#fetch<UpdateCampaignRes, UpdateCampaignPayload>(
      "/v1/campaigns",
      "PUT",
      this.#toUpdateCampaignPayload(id, body)
    );
  };

  deleteCampaign = async (
    id: DeleteCampaignReq["id"]
  ): Promise<DeleteCampaignRes> => {
    return this.#fetch<DeleteCampaignRes, DeleteCampaignReq>(
      "/v1/campaigns",
      "DELETE",
      { id }
    );
  };

  getContactById = async <Data extends Record<string, string>>(
    id: string
  ): Promise<GetContactByIdResParsed<Data>> => {
    const data = await this.#fetch<GetContactByIdRes>(
      `/v1/contacts/${id}`,
      "GET"
    );
    return {
      ...data,
      data: JSON.parse(data.data) as Data,
    };
  };

  getAllContacts = async <Data extends Record<string, string>>(): Promise<
    GetAllContactsResParsed<Data>
  > => {
    const data = await this.#fetch<GetAllContactsRes>("/v1/contacts", "GET");
    return data.map((contact) => ({
      ...contact,
      data: JSON.parse(contact.data) as Data,
    }));
  };

  getNumberOfContacts = async (): Promise<GetNumberOfContactsRes> => {
    return this.#fetch<GetNumberOfContactsRes>("/v1/contacts/count", "GET");
  };

  createContact = async <
    Data extends Record<string, string> = Record<string, string>,
  >(
    req: CreateContactReq<Data>
  ): Promise<CreateContactResParsed<Data>> => {
    const data = await this.#fetch<CreateContactRes>(
      "/v1/contacts",
      "POST",
      req
    );

    return {
      ...data,
      data: JSON.parse(data.data) as Data,
    };
  };

  subscribeContact = async (
    req: SubscribeContactReq
  ): Promise<SubscribeContactRes> => {
    return this.#fetch<SubscribeContactRes>(
      "/v1/contacts/subscribe",
      "POST",
      req
    );
  };

  unsubscribeContact = async (
    req: UnsubscribeContactReq
  ): Promise<UnsubscribeContactRes> => {
    return this.#fetch<UnsubscribeContactRes>(
      "/v1/contacts/unsubscribe",
      "POST",
      req
    );
  };

  updateContact = async <
    Data extends Record<string, string> = Record<string, string>,
  >(
    req: UpdateContactReq<Data>
  ): Promise<UpdateContactResParsed<Data>> => {
    const data = await this.#fetch<UpdateContactRes>(
      "/v1/contacts",
      "PUT",
      req
    );

    return {
      ...data,
      data: JSON.parse(data.data) as Data,
    };
  };

  deleteContact = async <
    Data extends Record<string, string> = Record<string, string>,
  >(
    req: DeleteContactReq
  ): Promise<DeleteContactResParsed<Data>> => {
    const data = await this.#fetch<DeleteContactRes>(
      "/v1/contacts",
      "DELETE",
      req
    );

    return {
      ...data,
      data: JSON.parse(data.data) as Data,
    };
  };
}

export default PlunkApiClient;

export type * from "./types";

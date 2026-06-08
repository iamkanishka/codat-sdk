import { Resource } from "../resource";
import type { CompanyId, ConnectionId } from "../types";

export interface FileMetadata {
  fileName: string;
  displayName?: string;
  sourceType?: string;
  uploadedDate?: string;
  modifiedDate?: string;
}

export class Files extends Resource {
  async list(companyId: CompanyId | string, signal?: AbortSignal): Promise<FileMetadata[]> {
    const { data } = await super.httpGet<FileMetadata[]>(
      `/companies/${companyId}/files`,
      undefined,
      signal,
    );
    return data;
  }
  async upload(
    companyId: CompanyId | string,
    connectionId: ConnectionId | string,
    fileData: Blob | ArrayBuffer,
    contentType: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await super.postBinary(
      `/companies/${companyId}/connections/${connectionId}/files`,
      fileData,
      contentType,
      signal,
    );
  }
  async download(
    companyId: CompanyId | string,
    date?: string,
    signal?: AbortSignal,
  ): Promise<ArrayBuffer> {
    const params = date != null ? { date } : undefined;
    const { data } = await super.httpGet<ArrayBuffer>(
      `/companies/${companyId}/files/download`,
      params,
      signal,
    );
    return data;
  }
}

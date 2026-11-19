import { api } from "./client";


export async function getDocumentPdf(documentId: string): Promise<Blob> {
    const response = await api.get<Blob>(`/api/documents/${documentId}/file`, { responseType: 'blob', timeout: 60000 },)
    return response.data

}
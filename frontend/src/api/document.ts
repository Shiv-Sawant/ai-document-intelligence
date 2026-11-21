import { api } from "./client";

export type DocumentStatus = | 'uploaded' | 'processing' | 'completed' | 'failed'

export interface Document {
    id: string;
    filename: string;
    status: DocumentStatus;
    created_at?: string;
    error_message?: string | null;
}

export interface ProcessResult {
    document_id: string
    status: "processing"
    message:string
}

export async function getDocuments(): Promise<Document[]> {
    const response = await api.get<Document[] | { documents: Document[] }>("/api/documents")
    return Array.isArray(response.data) ? response.data : response.data.documents
}

export async function uploadDocument(file: File): Promise<Document> {
    const formData = new FormData()
    formData.append("file", file, file.name);

    const response = await api.post<Document>("/api/documents/upload", formData)
    return response.data
}

export async function processDocument(documentId: string): Promise<ProcessResult> {
    const response = await api.post<ProcessResult>(`/api/documents/${documentId}/process`)
    return response.data
}

export async function deleteDocument(documentId: string): Promise<void> {
    await api.delete(`/api/documents/${documentId}`)
}
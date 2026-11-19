import { api } from "./client";


export interface AskRequest {
    query: string;
    document_id?: string;
    top_k: number;
}

export interface Source {
    source_number: number;
    document_id: string;
    filename: string;
    page_number: number;
    chunk_id: string;
    similarity: number;
}

export interface AskResponse {
    question: string;
    answer: string;
    sources: Source[]
}

export async function askQuestion(request: AskRequest): Promise<AskResponse> {
    const { data } = await api.post<AskResponse>("/api/qa/ask", request, { timeout: 120000 })
    return data
}
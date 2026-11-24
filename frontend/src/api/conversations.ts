import { api } from "./client";
import type { Source } from "./qa";

export interface Conversation {
    id: string;
    title: string;
    created_at: string;
    updated_at: string;
}

export interface ChatMessage {
    id: string;
    conversation_id: string;
    role: "user" | "assistant";
    content: string;
    sources: Source[] | null;
    created_at: string;
}

export interface SendMessageRequest {
    query: string;
    document_id?: string;
    top_k: number;
}

export async function getConversations(): Promise<Conversation[]> {
    const { data } = await api.get<Conversation[]>('/api/conversations')
    return data
}

export async function createConversation(): Promise<Conversation> {
    console.log('createConversationcreateConversation')
    const { data } = await api.post('/api/conversations', { title: 'New conversation' })
    return data
}

export async function getConversationMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data } = await api.get(`/api/conversations/${conversationId}/messages`)
    return data
}

export async function sendConversationMessage({ conversationId, request }: { conversationId: string; request: SendMessageRequest }): Promise<ChatMessage> {
    console.log(conversationId,request,'conversationId,requestconversationId,request')
    const { data } = await api.post(`/api/conversations/${conversationId}/messages`, request, { timeout: 120000 })
    return data
}

export async function deleteConversation(conversationId: string): Promise<void> {
    await api.delete(`/api/conversations/${conversationId}`)
}
import { api } from "./client";

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse {
    access_token: string;
    token_type: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
}

export interface AuthUser {
    id: string;
    email: string
}

export async function registerUser(data: RegisterRequest) {
    const response = await api.post('/api/auth/register', data)
    return response.data
}

export async function loginUser(data: LoginRequest) {
    const response = await api.post<LoginResponse>("/api/auth/login", data)
    return response.data
}

export async function getCurrentUser(): Promise<AuthUser> {
    const response = await api.get('/api/auth/me')
    return response.data

}


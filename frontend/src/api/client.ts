import axios from "axios";

export const AUTH_UNAUTHORIZED_EVENT = "auth:unauthorized"

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL ?? "",
    timeout: 30000,
})

api.interceptors.request.use((config) => {
    const token = sessionStorage.getItem("access_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
})

api.interceptors.response.use((response) => response,
    (error) => {
        if (axios.isAxiosError(error) && error.response?.status == 401) {
            const url = error.config?.url ?? ""

            const isLoginRequest = url.includes('/api/auth/login')

            const requestAuthorization = error.config?.headers?.Authorization

            const currentToken = sessionStorage.getItem('access_token')

            const belongsToCurrentSession = Boolean(currentToken) && requestAuthorization == `Bearer ${currentToken}`

            
            if (!isLoginRequest && belongsToCurrentSession) {
                console.warn("[AUTH] Unauthorized response", {
                    url,
                    status: error.response?.status,
                });
                window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
            }
        }
        return Promise.reject(error)
    })
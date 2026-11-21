import { createContext } from "react";
import type { AuthUser, LoginRequest } from "../api/auth";


export interface AuthContextValue {
    user: AuthUser | null;
    isAuthenticated: boolean;
    isCheckingAuth: boolean;
    authError: boolean;
    retryAuth: () => void;
    login: (credentials: LoginRequest) => void;
    isLoading: boolean;
    error: Error | null;
    logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null) 
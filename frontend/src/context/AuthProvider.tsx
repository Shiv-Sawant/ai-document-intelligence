import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { AUTH_UNAUTHORIZED_EVENT } from "../api/client";
import { getCurrentUser, loginUser } from "../api/auth";
import { AuthContext } from "./auth-context";

interface AuthProviderProps {
    children: ReactNode
}

export default function AuthProvider({ children }: AuthProviderProps) {
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('access_token'))

    const logout = useCallback(() => {
        console.trace("[AUTH] logout called");
        console.warn("[AUTH] logout() called");
        console.trace("[AUTH] Logout stack trace");

        sessionStorage.removeItem('access_token')
        queryClient.clear()
        setToken(null)
        navigate('/login', { replace: true })
    }, [navigate, queryClient])

    useEffect(() => {
        window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout)
        return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout)
    }, [logout])


    const userQuery = useQuery({
        queryKey: ['auth', 'me', token],
        queryFn: getCurrentUser,
        enabled: Boolean(token),
        retry: false,
        staleTime: 60_000,
        refetchOnWindowFocus: false
    })

    useEffect(() => {
        console.log("[AUTH STATE]", {
            pathname: window.location.pathname,
            hasToken: Boolean(token),
            queryStatus: userQuery.status,
            isSuccess: userQuery.isSuccess,
            isError: userQuery.isError,
        });
    }, [
        token,
        userQuery.status,
        userQuery.isSuccess,
        userQuery.isError,
    ]);


    const loginMutation = useMutation({
        mutationFn: loginUser,

        onSuccess: (data) => {
            queryClient.clear()

            sessionStorage.setItem('access_token', data.access_token)

            setToken(data.access_token)

            navigate('/dashboard', { replace: true })
        }
    })

    const value = useMemo(() => ({
        user: token ? (userQuery.data ?? null) : null,
        isAuthenticated: Boolean(token) && userQuery.isSuccess,

        isCheckingAuth: Boolean(token) && userQuery.isPending,

        authError: Boolean(token) && userQuery.isError,

        retryAuth: () => { void userQuery.refetch() },

        login: loginMutation.mutate,
        isLoading: loginMutation.isPending,
        error: loginMutation.error,
        logout,
    }), [
        token,
        userQuery.data,
        userQuery.isSuccess,
        userQuery.isPending,
        userQuery.isError,
        userQuery.refetch,
        loginMutation.mutate,
        loginMutation.isPending,
        loginMutation.isError,
        logout
    ])

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}
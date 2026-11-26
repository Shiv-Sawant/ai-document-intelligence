import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    MemoryRouter,
    Route,
    Routes,
    useLocation,
} from "react-router";

import AuthProvider from "./AuthProvider";
import { useAuth } from "../hooks/useAuth";

const authMocks = vi.hoisted(() => ({
    loginUser: vi.fn(),
    getCurrentUser: vi.fn(),
}));

vi.mock("../api/auth", () => ({
    loginUser: authMocks.loginUser,
    getCurrentUser: authMocks.getCurrentUser,
}));

function AuthTestComponent() {
    const {
        user,
        login,
        logout,
        isAuthenticated,
        isCheckingAuth,
        authError,
    } = useAuth();

    const location = useLocation();

    return (
        <div>
            <p data-testid="pathname">{location.pathname}</p>

            <p data-testid="auth-status">
                {isCheckingAuth
                    ? "checking"
                    : isAuthenticated
                        ? "authenticated"
                        : authError
                            ? "error"
                            : "unauthenticated"}
            </p>

            <p data-testid="user-email">
                {user?.email ?? "No user"}
            </p>

            <button
                onClick={() =>
                    login({
                        email: "test@example.com",
                        password: "Password123!",
                    })
                }
            >
                Login
            </button>

            <button onClick={logout}>Logout</button>
        </div>
    );
}

function renderAuthProvider() {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });

    const result = render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={["/login"]}>
                <AuthProvider>
                    <Routes>
                        <Route
                            path="/login"
                            element={<AuthTestComponent />}
                        />
                        <Route
                            path="/dashboard"
                            element={<AuthTestComponent />}
                        />
                    </Routes>
                </AuthProvider>
            </MemoryRouter>
        </QueryClientProvider>
    );

    return { ...result, queryClient };
}

describe("AuthProvider", () => {
    beforeEach(() => {
        sessionStorage.clear();
        authMocks.loginUser.mockReset();
        authMocks.getCurrentUser.mockReset();

        authMocks.getCurrentUser.mockResolvedValue({
            id: "user-123",
            email: "test@example.com",
        });
    });

    it("starts unauthenticated without a token", () => {
        renderAuthProvider();

        expect(
            screen.getByTestId("auth-status")
        ).toHaveTextContent("unauthenticated");
    });

    it("logs in and stores the token", async () => {
        authMocks.loginUser.mockResolvedValue({
            access_token: "test-jwt-token",
            token_type: "bearer",
        });

        renderAuthProvider();

        await userEvent.click(
            screen.getByRole("button", { name: "Login" })
        );

        await waitFor(() => {
            expect(
                sessionStorage.getItem("access_token")
            ).toBe("test-jwt-token");
        });

        await waitFor(() => {
            expect(
                screen.getByTestId("auth-status")
            ).toHaveTextContent("authenticated");
        });

        expect(
            screen.getByTestId("pathname")
        ).toHaveTextContent("/dashboard");

        expect(
            screen.getByTestId("user-email")
        ).toHaveTextContent("test@example.com");
    });

    it("logs out and clears the token", async () => {
        sessionStorage.setItem(
            "access_token",
            "existing-token"
        );

        const { queryClient } = renderAuthProvider();

        await waitFor(() => {
            expect(
                screen.getByTestId("auth-status")
            ).toHaveTextContent("authenticated");
        });

        await userEvent.click(
            screen.getByRole("button", { name: "Logout" })
        );

        await waitFor(() => {
            expect(
                sessionStorage.getItem("access_token")
            ).toBeNull();
        });

        expect(
            screen.getByTestId("pathname")
        ).toHaveTextContent("/login");

        expect(
            queryClient.getQueryData([
                "auth",
                "me",
                "existing-token",
            ])
        ).toBeUndefined();

        // Verify that no authenticated user remains.
        expect(
            screen.getByTestId("auth-status")
        ).toHaveTextContent("unauthenticated");
    });

    it("restores authentication from a saved token", async () => {
        sessionStorage.setItem(
            "access_token",
            "saved-token"
        );

        renderAuthProvider();

        await waitFor(() => {
            expect(
                screen.getByTestId("auth-status")
            ).toHaveTextContent("authenticated");
        });

        expect(authMocks.getCurrentUser).toHaveBeenCalled();
    });

    it("preserves the token on a temporary verification failure", async () => {
        sessionStorage.setItem(
            "access_token",
            "saved-token"
        );

        authMocks.getCurrentUser.mockRejectedValue(
            new Error("Backend temporarily unavailable")
        );

        renderAuthProvider();

        await waitFor(() => {
            expect(
                screen.getByTestId("auth-status")
            ).toHaveTextContent("error");
        });

        expect(
            sessionStorage.getItem("access_token")
        ).toBe("saved-token");
    });
});
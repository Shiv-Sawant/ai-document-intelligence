import { render, screen } from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
} from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ProtectedRoute from "./ProtectedRoute";

const mockAuth = vi.hoisted(() => ({
  state: {
    isAuthenticated: false,
    isCheckingAuth: false,
    authError: false,
    retryAuth: vi.fn(),
  },
}));

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => mockAuth.state,
}));

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route
            path="/dashboard"
            element={<h1>Dashboard</h1>}
          />
        </Route>

        <Route
          path="/login"
          element={<h1>Login Page</h1>}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    mockAuth.state.isAuthenticated = false;
    mockAuth.state.isCheckingAuth = false;
    mockAuth.state.authError = false;
    mockAuth.state.retryAuth.mockClear();
  });

  it("redirects unauthenticated users", () => {
    renderProtectedRoute();

    expect(
      screen.getByText("Login Page")
    ).toBeInTheDocument();
  });

  it("allows authenticated users", () => {
    mockAuth.state.isAuthenticated = true;

    renderProtectedRoute();

    expect(
      screen.getByText("Dashboard")
    ).toBeInTheDocument();
  });

  it("shows loading while verifying authentication", () => {
    mockAuth.state.isCheckingAuth = true;

    renderProtectedRoute();

    expect(
      screen.getByText("Verifying your session...")
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Login Page")
    ).not.toBeInTheDocument();
  });

  it("shows a retry option on authentication errors", () => {
    mockAuth.state.authError = true;

    renderProtectedRoute();

    expect(
      screen.getByText("Unable to verify your session")
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Try again",
      })
    ).toBeInTheDocument();
  });
});
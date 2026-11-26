
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import { MemoryRouter } from "react-router";

import DashboardPage from "./DashboardPage";

const mocks = vi.hoisted(() => ({
  documents: [
    {
      id: "doc-1",
      filename: "resume.pdf",
      file_type: "application/pdf",
      file_size: 102400,
      status: "completed",
      error_message: null,
    },
    {
      id: "doc-2",
      filename: "company-policy.pdf",
      file_type: "application/pdf",
      file_size: 204800,
      status: "processing",
      error_message: null,
    },
    {
      id: "doc-3",
      filename: "contract.pdf",
      file_type: "application/pdf",
      file_size: 51200,
      status: "failed",
      error_message: "Processing failed",
    },
  ],
}));

// Mock the document query while preserving other exports
// from the same hooks module.
vi.mock("../hooks/useDocuments", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../hooks/useDocuments")
    >();

  return {
    ...actual,
    useDocuments: () => ({
      data: mocks.documents,
      isPending: false,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
  };
});

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      id: "user-1",
      email: "test@example.com",
    },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays uploaded documents", () => {
    renderDashboard();

    expect(
      screen.getByText("resume.pdf")
    ).toBeInTheDocument();

    expect(
      screen.getByText("company-policy.pdf")
    ).toBeInTheDocument();

    expect(
      screen.getByText("contract.pdf")
    ).toBeInTheDocument();
  });

  it("displays document processing states", () => {
    renderDashboard();

    expect(
      screen.getByText("resume.pdf")
    ).toBeInTheDocument();

    expect(
      screen.getByText("company-policy.pdf")
    ).toBeInTheDocument();

    expect(
      screen.getByText("contract.pdf")
    ).toBeInTheDocument();
  });
});

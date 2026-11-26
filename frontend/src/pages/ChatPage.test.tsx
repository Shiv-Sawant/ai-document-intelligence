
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
    waitFor,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    MemoryRouter,
    Route,
    Routes,
    useLocation,
} from "react-router";

import ChatPage from "./ChatPage";

const mocks = vi.hoisted(() => ({
    createConversation: vi.fn(),
    sendMessage: vi.fn(),
    deleteConversation: vi.fn(),
    conversations: [
        {
            id: "chat-1",
            title: "Python Experience",
            created_at: "2026-11-25T10:00:00Z",
            updated_at: "2026-11-25T10:00:00Z",
        },
        {
            id: "chat-2",
            title: "React Experience",
            created_at: "2026-11-25T11:00:00Z",
            updated_at: "2026-11-25T11:00:00Z",
        },
    ],
}));

vi.mock("../hooks/useAuth", () => ({
    useAuth: () => ({
        user: {
            id: "user-1",
            email: "test@example.com",
        },
        isAuthenticated: true,
    }),
}));

vi.mock("../hooks/useDocuments", () => ({
    useDocuments: () => ({
        data: [],
        isPending: false,
        isError: false,
    }),
}));

vi.mock("../hooks/useConversations", () => ({
    useConversations: () => ({
        data: mocks.conversations,
        isPending: false,
        isError: false,
    }),

    useConversationMessages: () => ({
        data: [],
        isPending: false,
        isError: false,
    }),

    useCreateConversation: () => ({
        mutateAsync: mocks.createConversation,
        isPending: false,
    }),

    useSendConversationMessage: () => ({
        mutateAsync: mocks.sendMessage,
        isPending: false,
    }),

    useDeleteConversation: () => ({
        mutateAsync: mocks.deleteConversation,
        isPending: false,
    }),
}));

function CurrentPath() {
    const location = useLocation();

    return (
        <div data-testid="current-path">
            {location.pathname}
        </div>
    );
}

function renderChat(initialPath = "/chat") {
    return render(
        <MemoryRouter initialEntries={[initialPath]}>
            <CurrentPath />

            <Routes>
                <Route path="/chat" element={<ChatPage />} />

                <Route
                    path="/chat/:conversationId"
                    element={<ChatPage />}
                />
            </Routes>
        </MemoryRouter>
    );
}

describe("ChatPage", () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mocks.createConversation.mockResolvedValue({
            id: "chat-3",
            title: "New conversation",
        });

        mocks.sendMessage.mockResolvedValue({
            role: "assistant",
            content: "Mocked answer",
        });

        mocks.deleteConversation.mockResolvedValue(
            undefined
        );
    });

    it("displays existing conversations", () => {
        renderChat();

        expect(
            screen.getByText("Python Experience")
        ).toBeInTheDocument();

        expect(
            screen.getByText("React Experience")
        ).toBeInTheDocument();
    });

    it("opens a previous conversation", async () => {
        renderChat();

        await userEvent.click(
            screen.getByRole("button", {
                name: /^Python Experience$/,
            })
        );

        expect(
            screen.getByTestId("current-path")
        ).toHaveTextContent("/chat/chat-1");
    });

    it("creates a new conversation", async () => {
        renderChat();

        await userEvent.click(
            screen.getByRole("button", {
                name: /New Chat/i,
            })
        );

        await waitFor(() => {
            expect(
                mocks.createConversation
            ).toHaveBeenCalledOnce();
        });

        expect(
            screen.getByTestId("current-path")
        ).toHaveTextContent("/chat/chat-3");
    });

    it("restores a conversation from its URL", () => {
        renderChat("/chat/chat-2");

        expect(
            screen.getByTestId("current-path")
        ).toHaveTextContent("/chat/chat-2");

        expect(
            screen.getByText("React Experience")
        ).toBeInTheDocument();
    });

    it("shows an empty conversation screen", () => {
        renderChat();

        expect(
            screen.getByText("Start a conversation")
        ).toBeInTheDocument();
    });


    it("sends a message to the selected conversation", async () => {
        renderChat("/chat/chat-1");

        const user = userEvent.setup();

        await user.type(
            screen.getByRole("textbox", {
                name: "Your question",
            }),
            "What is FastAPI?"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Send message",
            })
        );

        await waitFor(() => {
            expect(mocks.sendMessage).toHaveBeenCalledWith({
                conversationId: "chat-1",
                request: {
                    query: "What is FastAPI?",
                    document_id: undefined,
                    top_k: 5,
                },
            });
        });

        expect(
            mocks.createConversation
        ).not.toHaveBeenCalled();
    });

it("deletes the selected conversation", async () => {
  const confirmSpy = vi
    .spyOn(window, "confirm")
    .mockReturnValue(true);

  try {
    renderChat("/chat/chat-1");

    await userEvent.click(
      screen.getByRole("button", {
        name: "Delete Python Experience",
      })
    );

    await waitFor(() => {
      expect(
        mocks.deleteConversation
      ).toHaveBeenCalledWith("chat-1");
    });

    await waitFor(() => {
      expect(
        screen.getByTestId("current-path")
      ).toHaveTextContent("/chat");
    });
  } finally {
    confirmSpy.mockRestore();
  }
});

it("does not delete when confirmation is cancelled", async () => {
  const confirmSpy = vi
    .spyOn(window, "confirm")
    .mockReturnValue(false);

  try {
    renderChat("/chat/chat-1");

    await userEvent.click(
      screen.getByRole("button", {
        name: "Delete Python Experience",
      })
    );

    expect(
      mocks.deleteConversation
    ).not.toHaveBeenCalled();

    expect(
      screen.getByTestId("current-path")
    ).toHaveTextContent("/chat/chat-1");
  } finally {
    confirmSpy.mockRestore();
  }
});

});


import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  Bot,
  FileText,
  LoaderCircle,
  Menu,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

import { useAuth } from "../hooks/useAuth";
import { useDocuments } from "../hooks/useDocuments";
import {
  useConversations,
  useConversationMessages,
  useCreateConversation,
  useSendConversationMessage,
  useDeleteConversation,
} from "../hooks/useConversations";

import CitationText from "../components/CitationText";
import PdfViewer from "../components/PdfViewer";
import type { Source } from "../api/qa";
import type { ChatMessage } from "../api/conversations";

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;

    if (error.response?.status === 503) {
      return "AI service is temporarily unavailable.";
    }
  }

  return "Something went wrong. Please try again.";
}

export default function ChatPage() {
  const { user } = useAuth();

  const navigate = useNavigate()
  const { conversationId: routeConversationId } = useParams<{ conversationId: string }>()

  const conversationId = routeConversationId ?? null;

  const [question, setQuestion] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [selectedSource, setSelectedSource] = useState<Source | null>(
    null
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [localError, setLocalError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  const conversationsQuery = useConversations();
  const messagesQuery = useConversationMessages(conversationId);
  const documentsQuery = useDocuments();

  const createMutation = useCreateConversation();
  const sendMutation = useSendConversationMessage();
  const deleteMutation = useDeleteConversation();

  const conversations = conversationsQuery.data ?? [];
  const messages = messagesQuery.data ?? [];

  const documents = (documentsQuery.data ?? []).filter(
    (document) => document.status === "completed"
  );

  const isSending = createMutation.isPending || sendMutation.isPending;

  // Don't carry a selected conversation across users.
  useEffect(() => {
    setSelectedSource(null);
    setQuestion("");
    setDocumentId("");
    setLocalError("");
  }, [user?.id]);

  // Scroll to the latest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages.length, conversationId, isSending]);

  function selectConversation(id: string) {
    if (isSending) return;

    navigate(`/chat/${id}`);
    setSelectedSource(null);
    setLocalError("");
    setSidebarOpen(false);
  }

  async function handleNewChat() {
    if (isSending) return;

    setLocalError("");

    try {
      const conversation = await createMutation.mutateAsync();
      navigate(`/chat/${conversation.id}`);
      setQuestion("");
      setDocumentId("");
      setSidebarOpen(false);
    } catch (error) {
      setLocalError(getErrorMessage(error));
    }
  }

  async function handleDeleteConversation(id: string) {
    if (isSending || deleteMutation.isPending) return;

    if (!window.confirm("Delete this conversation and its messages?")) {
      return;
    }

    setLocalError("");

    try {
      await deleteMutation.mutateAsync(id);

      if (conversationId === id) {
        navigate("/chat", { replace: true });
        setSelectedSource(null);
        setQuestion("");
      }
    } catch (error) {
      setLocalError(getErrorMessage(error));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const query = question.trim();
    if (!query || sendingRef.current || isSending) return;

    sendingRef.current = true;
    setLocalError("");

    try {
      let activeConversationId = conversationId;
      console.log(activeConversationId, "activeConversationIdactiveConversationIdactiveConversationId")
      // First question can create a conversation automatically.
      if (!activeConversationId) {
        const created = await createMutation.mutateAsync();
        activeConversationId = created.id;

        navigate(`/chat/${created.id}`, {
          replace: true,
        });
      }

      await sendMutation.mutateAsync({
        conversationId: activeConversationId,
        request: {
          query,
          document_id: documentId || undefined,
          top_k: 5,
        },
      });

      setQuestion("");
    } catch (error) {
      setLocalError(getErrorMessage(error));
    } finally {
      sendingRef.current = false;
    }
  }

  function renderMessage(message: ChatMessage) {
    if (message.role === "user") {
      return (
        <div
          key={message.id}
          className="ml-auto max-w-[85%] rounded-2xl bg-blue-600 px-5 py-4 text-white"
        >
          {message.content}
        </div>
      );
    }

    const sources = message.sources ?? [];

    return (
      <div
        key={message.id}
        className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
      >
        <div className="mb-4 flex items-center gap-2 text-blue-400">
          <Bot size={20} />
          <span className="font-semibold">AI Answer</span>
        </div>

        <div className="text-sm leading-7 text-slate-200">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => (
                <p className="mb-3">
                  <CitationText
                    sources={sources}
                    onSourceClick={setSelectedSource}
                  >
                    {children}
                  </CitationText>
                </p>
              ),
              ul: ({ children }) => (
                <ul className="mb-4 list-disc space-y-2 pl-6">
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol className="mb-4 list-decimal space-y-2 pl-6">
                  {children}
                </ol>
              ),
              li: ({ children }) => (
                <li>
                  <CitationText
                    sources={sources}
                    onSourceClick={setSelectedSource}
                  >
                    {children}
                  </CitationText>
                </li>
              ),
              strong: ({ children }) => (
                <strong className="font-semibold text-white">
                  {children}
                </strong>
              ),
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>

        {sources.length > 0 && (
          <div className="mt-6 border-t border-slate-700 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-300">
              Retrieved Sources
            </h3>

            <div className="space-y-2">
              {sources.map((source) => (
                <button
                  key={`${source.source_number}-${source.chunk_id}`}
                  type="button"
                  onClick={() => setSelectedSource(source)}
                  className="flex w-full items-center gap-3 rounded-lg bg-slate-800 p-3 text-left hover:bg-slate-700"
                >
                  <FileText
                    size={18}
                    className="shrink-0 text-blue-400"
                  />

                  <div className="min-w-0">
                    <p className="break-all text-sm">
                      [Source {source.source_number}]{" "}
                      {source.filename}
                    </p>
                    <p className="text-xs text-slate-400">
                      Page {source.page_number} · Similarity{" "}
                      {(source.similarity * 100).toFixed(1)}%
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-white">
      {/* Sidebar */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-800 bg-slate-900 transition-transform md:static md:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 p-4">
          <span className="font-semibold">Chat History</span>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={handleNewChat}
            disabled={isSending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium hover:bg-blue-500 disabled:opacity-50"
          >
            <Plus size={18} />
            New Chat
          </button>
        </div>

        <nav
          aria-label="Saved conversations"
          className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3"
        >
          {conversationsQuery.isPending && (
            <p className="p-3 text-sm text-slate-400">
              Loading conversations...
            </p>
          )}

          {conversationsQuery.isError && (
            <p className="p-3 text-sm text-red-400">
              Unable to load conversations.
            </p>
          )}

          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`flex items-center gap-1 rounded-lg ${conversationId === conversation.id
                ? "bg-slate-700"
                : "hover:bg-slate-800"
                }`}
            >
              <button
                type="button"
                onClick={() => selectConversation(conversation.id)}
                disabled={isSending}
                className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left text-sm disabled:opacity-50"
              >
                <MessageSquare
                  size={16}
                  className="shrink-0 text-slate-400"
                />
                <span className="truncate">
                  {conversation.title}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDeleteConversation(conversation.id)
                }
                disabled={isSending || deleteMutation.isPending}
                aria-label={`Delete ${conversation.title}`}
                className="p-2 text-slate-400 hover:text-red-400 disabled:opacity-50"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-sm text-slate-300 hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to Documents
          </Link>
        </div>
      </aside>

      {/* Main chat */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="md:hidden"
            aria-label="Open sidebar"
          >
            <Menu size={22} />
          </button>

          <Bot size={27} className="text-blue-400" />

          <div>
            <h1 className="font-semibold">Ask Your Documents</h1>
            <p className="text-xs text-slate-400">
              Persistent AI conversations
            </p>
          </div>
        </header>

        <div className="border-b border-slate-800 px-5 py-3">
          <label
            htmlFor="chat-document"
            className="mb-2 block text-xs text-slate-400"
          >
            Search scope
          </label>
          <select
            id="chat-document"
            value={documentId}
            onChange={(event) => setDocumentId(event.target.value)}
            disabled={isSending}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="">All processed documents</option>
            {documents.map((document) => (
              <option key={document.id} value={document.id}>
                {document.filename}
              </option>
            ))}
          </select>
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {!conversationId ? (
              <div className="py-20 text-center">
                <Bot
                  size={46}
                  className="mx-auto mb-4 text-blue-400"
                />
                <h2 className="text-2xl font-semibold">
                  Start a conversation
                </h2>
                <p className="mt-3 text-slate-400">
                  Ask a question or create a new chat.
                </p>
              </div>
            ) : messagesQuery.isPending ? (
              <div
                role="status"
                className="flex justify-center gap-2 py-16 text-slate-400"
              >
                <LoaderCircle className="animate-spin" />
                Loading messages...
              </div>
            ) : messagesQuery.isError ? (
              <div
                role="alert"
                className="py-16 text-center"
              >
                <h2 className="text-xl font-semibold text-red-400">
                  Conversation unavailable
                </h2>

                <p className="mt-3 text-sm text-slate-400">
                  This conversation may have been deleted,
                  or you may not have permission to access it.
                </p>

                <button
                  type="button"
                  onClick={() => navigate("/chat", { replace: true })}
                  className="mt-5 rounded-lg bg-blue-600 px-5 py-2 hover:bg-blue-500"
                >
                  Start a new chat
                </button>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                No messages yet. Ask your first question.
              </div>
            ) : (
              messages.map(renderMessage)
            )}

            {isSending && (
              <div
                role="status"
                className="flex items-center gap-3 text-slate-400"
              >
                <LoaderCircle className="animate-spin" />
                Generating and saving your answer...
              </div>
            )}

            {localError && (
              <p role="alert" className="text-sm text-red-400">
                {localError}
              </p>
            )}

            <div ref={bottomRef} />
          </div>
        </main>

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-800 p-4"
        >
          <div className="mx-auto flex max-w-3xl gap-3">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask a question about your documents..."
              aria-label="Your question"
              maxLength={2000}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-blue-500"
            />

            <button
              type="submit"
              disabled={
                !question.trim() ||
                isSending ||
                (Boolean(conversationId) && messagesQuery.isPending)
              }
              aria-label="Send message"
              className="rounded-xl bg-blue-600 px-5 py-3 hover:bg-blue-500 disabled:opacity-50"
            >
              {isSending ? (
                <LoaderCircle
                  size={20}
                  className="animate-spin"
                />
              ) : (
                <Send size={20} />
              )}
            </button>
          </div>
        </form>
      </div>

      {selectedSource && (
        <PdfViewer
          documentId={selectedSource.document_id}
          filename={selectedSource.filename}
          pageNumber={selectedSource.page_number}
          onClose={() => setSelectedSource(null)}
        />
      )}
    </div>
  );
}

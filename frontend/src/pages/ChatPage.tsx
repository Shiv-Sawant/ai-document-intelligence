import { useState, type FormEvent } from 'react'
import type { AskResponse, Source } from '../api/qa'
import { useDocuments } from '../hooks/useDocuments'
import { useAskQuestion } from '../hooks/useAskQuestion'
import { isAxiosError } from 'axios'
import { ArrowLeft, Bot, FileText, LoaderCircle, Send } from 'lucide-react'
import { Link } from 'react-router'
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import PdfViewer from '../components/PdfViewer'
import CitationText from '../components/CitationText'

const ChatPage = () => {
    const [question, setQuestion] = useState('')
    const [documentId, setDocumentId] = useState('')
    const [history, setHistory] = useState<AskResponse[]>([])
    const [selectedSource, setSelectedSource] = useState<Source | null>(null)

    const documentsQuery = useDocuments()
    const askMutation = useAskQuestion()

    const documents = (documentsQuery.data ?? []).filter(
        (doc) => doc.status == 'completed'
    )

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        const query = question.trim()
        if (!query || askMutation.isPending) return
        try {
            const response = await askMutation.mutateAsync({
                query,
                document_id: documentId || undefined,
                top_k: 5
            })

            setHistory((prev) => [...prev, response])
            setQuestion('')
        } catch (error) {

        }
    }

    const errorMessage = isAxiosError(askMutation.error)
        ? askMutation.error.response?.data?.detail
        : null;
    return (
        <div className="flex min-h-screen flex-col bg-slate-950 text-white">
            <header className="border-b border-slate-800 px-6 py-5">
                <div className="mx-auto flex max-w-4xl items-center gap-4">
                    <Link
                        to="/dashboard"
                        aria-label="Back to dashboard"
                        className="rounded-lg p-2 hover:bg-slate-800"
                    >
                        <ArrowLeft size={20} />
                    </Link>

                    <Bot className="text-blue-400" size={28} />

                    <div>
                        <h1 className="text-xl font-semibold">
                            Ask Your Documents
                        </h1>
                        <p className="text-sm text-slate-400">
                            AI-powered answers with source citations
                        </p>
                    </div>
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-8">
                <div className="mb-6">
                    <label
                        htmlFor="document"
                        className="mb-2 block text-sm text-slate-400"
                    >
                        Search scope
                    </label>

                    <select
                        id="document"
                        value={documentId}
                        onChange={(e) => {
                            console.log(e.target.value)
                            setDocumentId(e.target.value);
                            setHistory([]);
                        }}
                        disabled={askMutation.isPending}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3"
                    >
                        <option value="">All processed documents</option>

                        {documents.map((document) => {
                            console.log(document.id, document, "documentdocument")
                            return (
                                <option key={document.id} value={document.id}>
                                    {document.filename}
                                </option>
                            )
                        })}
                    </select>
                </div>

                <div aria-live="polite" className="flex-1 space-y-8">
                    {history.length === 0 && (
                        <div className="py-16 text-center">
                            <Bot
                                className="mx-auto mb-4 text-blue-400"
                                size={48}
                            />
                            <h2 className="text-2xl font-semibold">
                                What would you like to know?
                            </h2>
                            <p className="mt-3 text-slate-400">
                                Ask questions about your uploaded documents.
                            </p>
                        </div>
                    )}

                    {history.map((item, index) => (
                        <div key={index} className="space-y-4">
                            <div className="ml-auto max-w-[85%] rounded-2xl bg-blue-600 px-5 py-4">
                                {item.question}
                            </div>

                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
                                <div className="mb-4 flex items-center gap-2 text-blue-400">
                                    <Bot size={20} />
                                    <span className="font-medium">AI Answer</span>
                                </div>

                                <div className="text-sm leading-7 text-slate-200">
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{
                                            p: ({ children }) => (
                                                <p className="mb-3">
                                                    <CitationText
                                                        sources={item.sources}
                                                        onSourceClick={setSelectedSource}
                                                    >
                                                        {children}
                                                    </CitationText>
                                                </p>
                                            ),
                                        }}
                                    >
                                        {item.answer}
                                    </ReactMarkdown>
                                </div>

                                {item.sources.length > 0 && (
                                    <div className="mt-6 border-t border-slate-700 pt-4">
                                        <h3 className="mb-3 text-sm font-semibold text-slate-300">
                                            Retrieved Sources
                                        </h3>

                                        <div className="space-y-2">
                                            {item.sources.map((source) => (
                                                <button
                                                    key={source.chunk_id}
                                                    type='button'
                                                    onClick={() => setSelectedSource(source)}
                                                    className="flex w-full items-center gap-3 rounded-lg bg-slate-800 p-3 text-left transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400"
                                                    aria-label={`Open source ${source.source_number}, ${source.filename}, page ${source.page_number}`}
                                                >
                                                    <FileText
                                                        size={18}
                                                        className="shrink-0 text-blue-400"
                                                    />

                                                    <div className="min-w-0 flex-1">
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
                        </div>
                    ))}

                    {askMutation.isPending && (
                        <div role="status" className="flex items-center gap-3 text-slate-400">
                            <LoaderCircle className="animate-spin" size={20} />
                            Searching documents and generating an answer...
                        </div>
                    )}

                    {askMutation.isError && (
                        <p role="alert" className="text-sm text-red-400">
                            {typeof errorMessage === "string"
                                ? errorMessage
                                : "Failed to generate an answer. Please try again."}
                        </p>
                    )}
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="sticky bottom-0 mt-8 flex gap-3 border-t border-slate-800 bg-slate-950 py-5"
                >
                    <input
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Ask a question about your documents..."
                        aria-label="Your question"
                        maxLength={2000}
                        className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-blue-500"
                    />

                    <button
                        type="submit"
                        disabled={!question.trim() || askMutation.isPending}
                        className="rounded-xl bg-blue-600 px-5 py-3 hover:bg-blue-500 disabled:opacity-50"
                        aria-label="Send question"
                    >
                        <Send size={20} />
                    </button>
                </form>
            </main>

            {
                selectedSource && (
                    <PdfViewer
                        documentId={documentId}
                        filename={selectedSource.filename}
                        pageNumber={selectedSource.page_number}
                        key={selectedSource.document_id}
                        onClose={() => setSelectedSource(null)}
                    />
                )
            }
        </div>
    )
}

export default ChatPage

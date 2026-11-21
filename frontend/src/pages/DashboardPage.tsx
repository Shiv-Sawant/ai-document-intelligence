import React, { useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { isAxiosError } from 'axios';
import { useDeleteDocument, useDocuments, useProcessDocument, useUploadDocument } from '../hooks/useDocuments';
import { BrainCircuit, FileText, LoaderCircle, LogOut, MessageSquare, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router';

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return "Something went wrong. Please try again.";
}

const DashboardPage = () => {
  const { logout } = useAuth()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const documentsQuery = useDocuments()
  const uploadMutation = useUploadDocument()
  const processMutation = useProcessDocument()
  const deleteMutation = useDeleteDocument()

  const documents = documentsQuery.data ?? []

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setMessage("")
    setError("")

    try {
      await uploadMutation.mutateAsync(file)
      setMessage(`${file.name} uploaded successfully`)
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      event.target.value = "";
    }
  }

  const handleProcess = async (id: string) => {
    setMessage("")
    setError("")

    try {
      await processMutation.mutateAsync(id)
      setMessage(`Document processing started. The status will update automatically`)
    } catch (error) {
      setError(getErrorMessage(error));
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this document?')) return

    setMessage("")
    setError("")

    try {
      await deleteMutation.mutateAsync(id)
      setMessage('Document deleted')
    } catch (error) {
      setError(getErrorMessage(error))
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <BrainCircuit className="h-8 w-8 text-blue-400" />
            <div>
              <h1 className="text-xl font-bold">
                AI Document Intelligence
              </h1>
              <p className="text-xs text-slate-400">
                Your intelligent document workspace
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">
              Document Library
            </h2>
            <p className="mt-2 text-slate-400">
              Upload and prepare documents for AI-powered search.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt"
            className="hidden"
            onChange={handleUpload}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium hover:bg-blue-500 disabled:opacity-50"
          >
            {uploadMutation.isPending ? (
              <LoaderCircle size={18} className="animate-spin" />
            ) : (
              <Upload size={18} />
            )}
            {uploadMutation.isPending
              ? "Uploading..."
              : "Upload Document"}
          </button>
          <Link
            to="/chat"
            className="flex items-center gap-2 rounded-lg border border-blue-600 px-5 py-3 text-blue-400 hover:bg-blue-950"
          >
            <MessageSquare size={18} />
            Ask AI
          </Link>
        </div>

        {message && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-emerald-900 bg-emerald-950/40 p-4 text-sm text-emerald-300"
          >
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        <div className="mb-5 flex items-center justify-between">
          <p className="text-sm text-slate-400">
            {documents.length} document(s)
          </p>

          <button
            onClick={() => documentsQuery.refetch()}
            disabled={documentsQuery.isFetching}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={
                documentsQuery.isFetching ? "animate-spin" : ""
              }
            />
            Refresh
          </button>
        </div>

        {documentsQuery.isPending ? (
          <div className="py-20 text-center text-slate-400">
            Loading documents...
          </div>
        ) : documentsQuery.isError ? (
          <div role="alert" className="py-20 text-center text-red-400">
            {getErrorMessage(documentsQuery.error)}
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 p-16 text-center">
            <FileText className="mx-auto mb-4 text-slate-500" size={40} />
            <h3 className="text-lg font-semibold">
              No documents uploaded
            </h3>
            <p className="mt-2 text-slate-400">
              Upload your first PDF, DOCX, or TXT file.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="rounded-lg bg-blue-500/10 p-3">
                    <FileText className="text-blue-400" size={22} />
                  </div>

                  <div className="min-w-0">
                    <p className="break-all font-medium">
                      {doc.filename}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Status:{" "}
                      <span
                        className={
                          doc.status === "completed"
                            ? "text-emerald-400"
                            : doc.status === "failed"
                              ? "text-red-400"
                              : "text-amber-400"
                        }
                      >
                        {doc.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  {(doc.status === "uploaded" || doc.status === "failed") && (
                    <button
                      type="button"
                      onClick={() => handleProcess(doc.id)}
                      disabled={processMutation.isPending}
                      className="rounded-lg bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700 disabled:opacity-50"
                    >
                      {processMutation.isPending &&
                        processMutation.variables === doc.id
                        ? "Starting..."
                        : doc.status === "failed"
                          ? "Retry"
                          : "Process"}
                    </button>
                  )}

                  {doc.status === "processing" && (
                    <div className="flex items-center gap-2 px-3 text-sm text-blue-400">
                      <LoaderCircle size={16} className="animate-spin" />
                      Processing...
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    disabled={
                      deleteMutation.isPending ||
                      processMutation.isPending ||
                      doc.status === "processing"
                    }
                    aria-label={`Delete ${doc.filename}`}
                    className="rounded-lg border border-red-900/60 p-2 text-red-400 hover:bg-red-950 disabled:opacity-50"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

export default DashboardPage

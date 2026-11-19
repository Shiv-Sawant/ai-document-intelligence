import { useEffect, useState } from 'react'
import { getDocumentPdf } from '../api/files';
import { FileWarning, LoaderCircle, X } from 'lucide-react';


interface PdfViewerProps {
    documentId: string;
    filename: string;
    pageNumber: number;
    onClose: () => void;
}

const PdfViewer = ({ documentId, filename, pageNumber, onClose }: PdfViewerProps) => {
    const [pdfUrl, setPdfUrl] = useState<string | null>(null)
    const [error, setError] = useState("")
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false;
        let objectUrl: string | null = null

        setPdfUrl(null)
        setLoading(true)
        setError('')

        async function loadPdf() {
            try {
                const blob = await getDocumentPdf(documentId)

                if (cancelled) return

                objectUrl = URL.createObjectURL(
                    new Blob([blob], { type: 'application/pdf' })
                )
                setPdfUrl(objectUrl)
            } catch (error) {
                if (!cancelled) {
                    setError("Unable to load the PDF document.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadPdf()

        return () => {
            cancelled = true
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [documentId])


    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key == 'Escape') onClose()
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onClose])

    return (
        <div
            role="presentation"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 md:p-8"
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-label={`PDF preview: ${filename}`}
                className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
            >
                <header className="flex items-center justify-between gap-4 border-b border-slate-700 px-5 py-4 text-white">
                    <div className="min-w-0">
                        <h2 className="truncate font-semibold">
                            {filename}
                        </h2>
                        <p className="text-sm text-slate-400">
                            Referenced page: {pageNumber}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close PDF viewer"
                        className="rounded-lg p-2 hover:bg-slate-800"
                    >
                        <X size={20} />
                    </button>
                </header>

                <div className="min-h-0 flex-1">
                    {loading ? (
                        <div
                            role="status"
                            className="flex h-full items-center justify-center gap-3 text-slate-300"
                        >
                            <LoaderCircle className="animate-spin" />
                            Loading PDF...
                        </div>
                    ) : error ? (
                        <div
                            role="alert"
                            className="flex h-full flex-col items-center justify-center gap-3 text-red-300"
                        >
                            <FileWarning size={36} />
                            {error}
                        </div>
                    ) : pdfUrl ? (
                        <iframe
                            key={`${documentId}-${pageNumber}`}
                            title={`${filename}, page ${pageNumber}`}
                            src={`${pdfUrl}#page=${Math.max(1, pageNumber)}`}
                            className="h-full w-full bg-white"
                        />
                    ) : null}
                </div>
            </section>
        </div>
    )
}

export default PdfViewer

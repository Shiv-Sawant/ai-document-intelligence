import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { deleteDocument, getDocuments, processDocument, uploadDocument } from "../api/document"
import { useAuth } from "./useAuth"

const DOCUMENTS_KEY = ['documents']

export function useDocuments() {
    const { isAuthenticated, user } = useAuth()

    return useQuery({
        queryKey: ['documents', user?.id],
        queryFn: getDocuments,
        enabled: isAuthenticated && Boolean(user?.id),

        refetchInterval: (query) => {
            const documents = query.state.data
            if (!documents) return false

            const hasProcessingDocuments = documents.some(
                (doc) => doc.status == 'processing'
            )

            return hasProcessingDocuments ? 2000 : false
        },

        refetchIntervalInBackground: false
    })
}

export function useUploadDocument() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: uploadDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: DOCUMENTS_KEY,
            })
        }
    })
}

export function useProcessDocument() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: processDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: DOCUMENTS_KEY,
            })
        }
    })
}

export function useDeleteDocument() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: deleteDocument,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: DOCUMENTS_KEY,
            })
        }
    })
}
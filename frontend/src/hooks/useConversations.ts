import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { createConversation, deleteConversation, getConversationMessages, getConversations, sendConversationMessage } from "../api/conversations";

export function useConversations() {
    const { user, isAuthenticated } = useAuth()

    return useQuery({
        queryKey: ['conversations', user?.id],
        queryFn: getConversations,
        enabled: isAuthenticated && Boolean(user?.id)
    })
}

export function useConversationMessages(conversationId: string | null) {
    const { user, isAuthenticated } = useAuth()

    return useQuery({
        queryKey: ['conversation-messages', user?.id, conversationId],
        queryFn: () => {
            if (!conversationId) {
                throw new Error("Conversation ID is required");
            }
            return getConversationMessages(conversationId)
        },
        enabled: isAuthenticated && Boolean(user?.id) && Boolean(conversationId)
    })
}

export function useCreateConversation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: createConversation,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });
        }
    })
}

export function useSendConversationMessage() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: sendConversationMessage,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ["conversation-messages"],
            });
            queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });
        }
    })
}

export function useDeleteConversation() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: deleteConversation,
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });

            queryClient.invalidateQueries({
                queryKey: ["conversation-messages"],
            });
        }
    })
}






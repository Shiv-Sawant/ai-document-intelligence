import { useMutation } from "@tanstack/react-query";
import { askQuestion } from "../api/qa";


export function useAskQuestion() {
    return useMutation({
        mutationFn:askQuestion
    })
}
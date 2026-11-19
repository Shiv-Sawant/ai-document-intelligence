import { useMutation } from "@tanstack/react-query";
import { loginUser } from "../api/auth";
import { useNavigate } from "react-router";


export function useAuth() {
    const navigate = useNavigate()

    const loginMutation = useMutation({
        mutationFn: loginUser,
        onSuccess: (data) => {
            sessionStorage.setItem('access_token', data.access_token)
            navigate("/dashboard", { replace: true })
        }
    })

    const logout = () => {
        sessionStorage.removeItem("access_token");
        navigate("/login", { replace: true });
    }

    return {
        login: loginMutation.mutate,
        isLoading: loginMutation.isPending,
        error: loginMutation.error,
        logout
    }
}
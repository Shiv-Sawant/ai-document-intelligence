import { Navigate, Outlet } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { LoaderCircle } from "lucide-react"

export default function ProtectedRoute() {
    const { isAuthenticated, isCheckingAuth, authError, retryAuth } = useAuth()

    if (isCheckingAuth) {
        return (
            <div
                role="status"
                className="flex min-h-screen items-center justify-center gap-3 bg-slate-950 text-white"
            >
                <LoaderCircle className="animate-spin" />
                Verifying your session...
            </div>
        );
    }

    if (authError) {
        return (
            <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-white">
                <h1 className="text-xl font-semibold">
                    Unable to verify your session
                </h1>

                <p className="text-sm text-slate-400">
                    Check your connection or backend server.
                </p>

                <button
                    onClick={retryAuth}
                    className="rounded-lg bg-blue-600 px-5 py-2 hover:bg-blue-500"
                >
                    Try again
                </button>
            </main>
        );
    }

    if (!isAuthenticated) {
        console.trace("[PROTECTED ROUTE] Redirecting to login");

        return (
            <Navigate to='/login' replace />
        )
    }

    return <Outlet />

}
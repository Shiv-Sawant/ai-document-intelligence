import { useMutation } from '@tanstack/react-query'
import React, { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { registerUser } from '../api/auth'
import { isAxiosError } from 'axios'

const RegisterPage = () => {
    const navigate = useNavigate()

    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [formError, setFormError] = useState("")

    const mutation = useMutation({
        mutationFn: registerUser,
        onSuccess: () => {
            navigate('/login', { replace: true })
        }
    })

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setFormError('')

        if (confirmPassword != password) {
            setFormError('Password do not match')
            return
        }

        mutation.mutate({ email, password })
    }

    const apiError = isAxiosError(mutation.error)
        ? mutation.error.response?.data?.detail
        : null;

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-white">
        <h1 className="text-2xl font-bold">Create an account</h1>
        <p className="mt-2 text-slate-400">
          Start analyzing documents with AI.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm">
              Password
            </label>
            <input
              id="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="mb-2 block text-sm">
              Confirm password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          {(formError || mutation.isError) && (
            <p role="alert" className="text-sm text-red-400">
              {formError ||
                (typeof apiError === "string"
                  ? apiError
                  : "Registration failed. Please try again.")}
            </p>
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium hover:bg-blue-500 disabled:opacity-50"
          >
            {mutation.isPending ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-400">
            Sign in
          </Link>
        </p>
      </div>
    </main>
    )
}

export default RegisterPage

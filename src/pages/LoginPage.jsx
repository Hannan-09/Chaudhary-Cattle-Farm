import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Lock, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'
import { CommonButton, InputField } from '../components/common'

export function LoginPage() {
  const { user, configured, signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      toast.error('Please enter both email and password.')
      return
    }
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      toast.success('Welcome back!')
      navigate('/', { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#e2f4fd] via-[#f4faff] to-[#fef9e7] p-4 sm:p-6">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#0099DB]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#FFE119]/25 blur-3xl" />

      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-[#cfe5f3] bg-white shadow-2xl shadow-[#005f93]/15 md:grid-cols-12">
        {/* Left Branded Panel */}
        <div className="brand-gradient relative flex flex-col items-center justify-between overflow-hidden px-6 pt-8 text-center text-white md:col-span-6 md:pt-10">
          <div className="pointer-events-none absolute -right-12 top-6 h-40 w-40 rounded-full bg-[#FFE119]/20 blur-2xl" />

          <div className="relative z-10 flex w-full flex-col items-center">
            <img
              src="/chaudhary_logo_new.png"
              alt="Chaudhary Cattle Farm"
              className="h-28 w-auto max-w-full object-contain drop-shadow-[0_4px_16px_rgba(255,255,255,0.45)] sm:h-32"
            />

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFE119] px-3.5 py-1 text-[11px] font-extrabold tracking-widest text-[#005f93] shadow-sm">
              PURE DAIRY • SINCE 1985
            </div>

            <img
              src="/chaudhary_slog.png"
              alt="Milk means more"
              className="mt-4 h-24 w-auto object-contain drop-shadow-md sm:h-28"
            />
          </div>

          <div className="relative z-10 -mx-6 mt-2 w-[calc(100%+3rem)]">
            <img
              src="/milk.png"
              alt="Fresh milk splash"
              className="mx-auto max-h-40 w-full object-cover object-bottom drop-shadow-lg sm:max-h-48"
            />
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-6">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0099DB]">
              Farm Admin Portal
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Welcome Back
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Sign in to manage daily milk entries, feed stock, suppliers &amp; reports.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!configured && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Supabase credentials not set</p>
                  <p className="mt-0.5">
                    Copy <code>.env.example</code> to <code>.env.local</code> and add{' '}
                    <code>VITE_SUPABASE_URL</code> and{' '}
                    <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>.
                  </p>
                </div>
              </div>
            )}

            <InputField
              label="Email Address"
              required
              type="email"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@chaudharyfarm.com"
              autoComplete="email"
              autoFocus
            />

            <InputField
              label="Password"
              required
              type="password"
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
            />

            <CommonButton
              type="submit"
              size="lg"
              className="mt-2 w-full font-bold"
              loading={submitting}
              loadingText="Signing in..."
              disabled={!configured}
            >
              Sign In to Dashboard
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </CommonButton>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[11px] font-medium text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Protected by Supabase Auth • Private Farm Access
          </div>
        </div>
      </div>
    </div>
  )
}

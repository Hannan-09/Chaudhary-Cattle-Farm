import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function ProtectedRoute() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F8FC]">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-20 w-44 items-center justify-center overflow-hidden">
            <img
              src="/chaudhary_logo.png"
              alt="Chaudhary Cattle Farm"
              className="h-32 w-auto max-w-none object-contain"
            />
          </div>
          <div className="h-7 w-7 animate-spin rounded-full border-3 border-[#0099DB]/20 border-t-[#0099DB]" />
          <p className="text-xs font-semibold tracking-wide text-slate-500">
            Loading farm portal...
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

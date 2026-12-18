import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';

export function NotFoundPage() {
  const userProfile = useAuthStore((s) => s.userProfile);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-8">
        <BrandMark navigateTo="/" />
      </div>
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-4">
        <p className="font-mono text-xs text-[#1E4B8F] font-semibold">HTTP 404</p>
        <h1 className="font-serif text-3xl font-semibold text-slate-900">Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The requested banking route is unavailable or has been moved.
        </p>
        <div className="pt-2">
          <Link
            to={userProfile ? '/dashboard' : '/'}
            className="inline-block px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-sm font-medium hover:bg-[#1E4B8F]"
          >
            {userProfile ? 'Return to Dashboard' : 'Return to Home'}
          </Link>
        </div>
      </div>
    </div>
  );
}

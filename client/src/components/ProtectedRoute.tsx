import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DashboardSkeleton } from './Skeleton';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [slowStart, setSlowStart] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlowStart(false);
      return;
    }
    const timer = setTimeout(() => setSlowStart(true), 2500);
    return () => clearTimeout(timer);
  }, [loading]);

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-4">
        {slowStart && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-2.5 text-xs text-indigo-700 dark:text-indigo-300">
            Waking up the server — first request on free hosting may take up to 30 seconds...
          </div>
        )}
        <DashboardSkeleton />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ReactNode } from 'react';

interface AdminGuardProps {
  children: ReactNode;
  requireSuperAdmin?: boolean;
}

export default function AdminGuard({ children, requireSuperAdmin = false }: AdminGuardProps) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isAdmin =
    user.role === 'admin' ||
    user.role === 'prohori_admin' ||
    user.role === 'super_admin';
  const isSuperAdmin = user.role === 'super_admin';

  if (!isAdmin || (requireSuperAdmin && !isSuperAdmin)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { hasEntitlement, useAuth } from '../../../contexts/AuthContext';

/** Shared staff LMS session: base path, API credentials, and create-course eligibility. */
export function useStaffLms() {
  const { user, usingMocks } = useAuth();
  const { pathname } = useLocation();
  const entitled = hasEntitlement(user, 'INSTITUTE');
  const base = pathname.startsWith('/lecturer') ? '/lecturer' : '/organiser';
  const token = !usingMocks ? user?.accessToken : undefined;
  const orgId = user?.organisationId;
  const apiReady = Boolean(token && orgId && entitled && !usingMocks);

  const canCreateCourse = useMemo(() => {
    if (!user || usingMocks) return false;
    if (user.role === 'organiser' || user.role === 'admin') return true;
    const r = user.staffRole;
    return r === 'OWNER' || r === 'ADMIN' || r === 'TEACHER';
  }, [user, usingMocks]);

  return { user, usingMocks, entitled, token, orgId, apiReady, base, canCreateCourse };
}
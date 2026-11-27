import { useAuth } from '../../../contexts/AuthContext';

/** Student API session: `token` is set only when real API mode is active for a student. */
export function useStudentToken() {
  const { user, usingMocks } = useAuth();
  const token = !usingMocks && user?.role === 'student' ? user.accessToken : undefined;
  return { token, usingMocks, user };
}

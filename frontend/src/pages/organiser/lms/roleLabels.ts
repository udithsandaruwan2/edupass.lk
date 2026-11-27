import type { BatchRole } from '../../../api/lms';

export const BATCH_ROLE_LABEL: Record<BatchRole, string> = {
  COORDINATOR: 'Coordinator',
  LECTURER: 'Lecturer',
  MODERATOR: 'Moderator (TA)',
};
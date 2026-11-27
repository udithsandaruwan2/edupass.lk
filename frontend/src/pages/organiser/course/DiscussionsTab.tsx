import React, { useMemo } from 'react';
import {
  createStaffThread,
  getStaffThread,
  listStaffThreads,
  moderatePost,
  moderateThread,
  replyStaffThread,
} from '../../../api/lms';
import { DiscussionBoard, type DiscussionAdapter } from '../../../components/lms/DiscussionBoard';
import { useCourse } from './CourseContext';

export const DiscussionsTab: React.FC = () => {
  const { token, orgId, course } = useCourse();
  const adapter = useMemo<DiscussionAdapter>(
    () => ({
      list: () => listStaffThreads(token, orgId, course.id),
      create: (body) => createStaffThread(token, orgId, course.id, body),
      get: (id) => getStaffThread(token, orgId, id),
      reply: (id, body) => replyStaffThread(token, orgId, id, { body }),
      moderation: {
        thread: (id, patch) => moderateThread(token, id, { organisationId: orgId, ...patch }),
        post: (id, patch) => moderatePost(token, id, { organisationId: orgId, ...patch }),
      },
    }),
    [token, orgId, course.id],
  );
  return <DiscussionBoard adapter={adapter} />;
};

import React from 'react';
import { Badge, type BadgeTone } from '../../../components/ui/Primitives';

/** Course-level status chip derived from progress. */
export const CourseStatus: React.FC<{ done: number; total: number }> = ({ done, total }) => {
  let tone: BadgeTone = 'neutral';
  let text = 'Not started';
  if (total > 0 && done >= total) {
    tone = 'success';
    text = 'Completed';
  } else if (done > 0) {
    tone = 'brand';
    text = 'In progress';
  }
  return <Badge tone={tone}>{text}</Badge>;
};

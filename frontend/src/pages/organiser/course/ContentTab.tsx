import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { createLmsModule, listStaffLmsModules, updateLmsModule, type ApiStaffModule } from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Field';
import { EmptyState, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';
import { ModuleCard } from './ModuleCard';

export const ContentTab: React.FC = () => {
  const { token, orgId, course, canAuthor, reload } = useCourse();
  const toast = useToast();
  const [modules, setModules] = useState<ApiStaffModule[] | null>(null);
  const [title, setTitle] = useState('');

  const load = useCallback(() => {
    void listStaffLmsModules(token, orgId, course.id)
      .then(setModules)
      .catch((e) => {
        setModules([]);
        toast(errorMessage(e, 'Could not load content'), { tone: 'error' });
      });
  }, [token, orgId, course.id, toast]);

  useEffect(load, [load]);

  const add = async () => {
    if (title.trim().length < 2) return;
    try {
      await createLmsModule(token, { organisationId: orgId, batchId: course.id, title: title.trim() });
      setTitle('');
      toast('Module added as a draft — publish it when it is ready');
      load();
    } catch (e) {
      toast(errorMessage(e, 'Could not add module'), { tone: 'error' });
    }
  };

  const move = async (i: number, dir: -1 | 1) => {
    if (!modules || !modules[i + dir]) return;
    const order = [...modules];
    [order[i], order[i + dir]] = [order[i + dir]!, order[i]!];
    // Renumber by position so gaps/ties from older data never block a swap.
    try {
      await Promise.all(
        order.flatMap((m, pos) => (m.sortOrder === pos ? [] : [updateLmsModule(token, m.id, { organisationId: orgId, sortOrder: pos })])),
      );
      load();
    } catch (e) {
      toast(errorMessage(e, 'Could not reorder'), { tone: 'error' });
    }
  };

  if (modules === null) {
    return <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  }

  return (
    <div className="space-y-4">
      {canAuthor && (
        <form
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Input className="flex-1" label="Add a module" placeholder="e.g. Term 1 — Microeconomics" value={title} onValueChange={setTitle} />
          <Button type="submit" disabled={title.trim().length < 2}><Plus className="size-4" aria-hidden="true" />Add module</Button>
        </form>
      )}
      {modules.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-5" aria-hidden="true" />}
          title="No modules yet"
          description={canAuthor ? 'Modules group materials, assignments and quizzes. Add one above to start building the course.' : 'The lecturer has not added any modules yet.'}
        />
      ) : (
        modules.map((m, i) => (
          <ModuleCard key={m.id} module={m} index={i} count={modules.length} onMove={(d) => void move(i, d)} onChanged={() => { load(); reload(); }} />
        ))
      )}
    </div>
  );
};

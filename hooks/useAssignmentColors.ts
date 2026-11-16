import { useCallback, useSyncExternalStore } from 'react';

import { scheduleService } from '@/services/scheduleService';
import { subjectColorService } from '@/services/subjectColorService';
import {
  subjectPresentation,
  SubjectPresentation,
} from '@/utils/subjectColors/colorSpace';
import { subjectColorId } from '@/utils/subjectColors/semantics';

export function useAssignmentColors() {
  const settings = scheduleService.getSettings();
  const scope = settings.selectedGroupId ? `${settings.selectedGroupId}:${settings.group}` : '';
  const snapshot = useCallback(() => subjectColorService.snapshot(scope), [scope]);
  const assignments = useSyncExternalStore(subjectColorService.subscribe, snapshot, snapshot);

  return useCallback(
    (subjectName: string): SubjectPresentation => {
      const color = assignments[subjectColorId({ name: subjectName })]?.color || '#638bdf';
      return subjectPresentation(color);
    },
    [assignments],
  );
}

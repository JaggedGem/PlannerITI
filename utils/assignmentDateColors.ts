import { differenceInCalendarDays, isToday, isTomorrow, isYesterday } from 'date-fns';

import { subjectPresentation, SubjectPresentation } from './subjectColors/colorSpace';

export type AssignmentDateCategory =
  | 'today'
  | 'tomorrow'
  | 'overdue'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'
  | 'date';

const DATE_CATEGORY_COLORS: Record<AssignmentDateCategory, string> = {
  today: '#ff6b6b',
  tomorrow: '#2ec4b6',
  overdue: '#ff4d6d',
  monday: '#4d96ff',
  tuesday: '#2ec4b6',
  wednesday: '#9b87f5',
  thursday: '#f4b942',
  friday: '#ff8c42',
  saturday: '#d85a77',
  sunday: '#7b6fd0',
  date: '#638bdf',
};

export function assignmentDateCategory(dueDate: string): AssignmentDateCategory {
  const date = new Date(dueDate);
  if (isToday(date)) return 'today';
  if (isTomorrow(date)) return 'tomorrow';
  if (isYesterday(date) || differenceInCalendarDays(date, new Date()) < 0) return 'overdue';
  switch (date.getDay()) {
    case 1:
      return 'monday';
    case 2:
      return 'tuesday';
    case 3:
      return 'wednesday';
    case 4:
      return 'thursday';
    case 5:
      return 'friday';
    case 6:
      return 'saturday';
    case 0:
      return 'sunday';
    default:
      return 'date';
  }
}

export function assignmentDatePresentation(dueDate: string): SubjectPresentation {
  return subjectPresentation(DATE_CATEGORY_COLORS[assignmentDateCategory(dueDate)]);
}

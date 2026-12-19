import {
  ContestStaffTaskStatus,
  ContestStaffTaskType,
  type ContestStaffProblemFields,
  type ContestStaffSettings,
  type ContestStaffTaskResponseDto,
  type ContestStaffUserFields,
} from 'types';
import type { ContestDataUI } from '../types';

export type StaffTaskFilters = {
  type: ContestStaffTaskType | '',
  onlyMine: boolean,
};

export type StaffTaskLocationGroup = {
  location: string,
  tasks: ContestStaffTaskResponseDto[],
};

export const getStaffSettings = (contest: ContestDataUI): Required<ContestStaffSettings> => {
  const settings = contest.settings as ContestDataUI['settings'] & ContestStaffSettings;
  return {
    staffEnabled: !!settings.staffEnabled,
    balloonsEnabled: !!settings.balloonsEnabled,
  };
};

export const isContestStaff = (contest: ContestDataUI) => !!(contest.user as ContestDataUI['user'] & ContestStaffUserFields).isStaff;

// the admins and managers of the contest can always open the Staff tab, the staff members only when it is enabled
export const canViewStaffTab = (contest: ContestDataUI) => {
  const { staffEnabled } = getStaffSettings(contest);
  const { isAdministrator, isManager } = contest.user;
  return staffEnabled && (isAdministrator || isManager || isContestStaff(contest));
};

export const getProblemColorName = (problem: ContestStaffProblemFields) => problem.colorName?.trim() || '';

// FIFO: the oldest tasks first; on the same time the first solve balloons go first
export const compareStaffTasks = (taskA: ContestStaffTaskResponseDto, taskB: ContestStaffTaskResponseDto) => {
  if (taskA.createdAt !== taskB.createdAt) {
    return taskA.createdAt - taskB.createdAt;
  }
  const firstSolveA = taskA.type === ContestStaffTaskType.BALLOON && taskA.details.firstSolve ? 0 : 1;
  const firstSolveB = taskB.type === ContestStaffTaskType.BALLOON && taskB.details.firstSolve ? 0 : 1;
  return firstSolveA - firstSolveB;
};

export const filterStaffTasks = (tasks: ContestStaffTaskResponseDto[], filters: StaffTaskFilters, nickname: string) => {
  return tasks.filter(task => {
    if (filters.type && task.type !== filters.type) {
      return false;
    }
    return !(filters.onlyMine && task.assignedTo?.nickname !== nickname);
  });
};

export const tasksByStatus = (tasks: ContestStaffTaskResponseDto[]) => {
  const result: Record<ContestStaffTaskStatus, ContestStaffTaskResponseDto[]> = {
    [ContestStaffTaskStatus.PENDING]: [],
    [ContestStaffTaskStatus.IN_PROGRESS]: [],
    [ContestStaffTaskStatus.DONE]: [],
    [ContestStaffTaskStatus.CANCELLED]: [],
  };
  for (const task of tasks) {
    result[task.status]?.push(task);
  }
  result[ContestStaffTaskStatus.PENDING].sort(compareStaffTasks);
  result[ContestStaffTaskStatus.IN_PROGRESS].sort(compareStaffTasks);
  // the last finished first
  result[ContestStaffTaskStatus.DONE].sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  result[ContestStaffTaskStatus.CANCELLED].sort((a, b) => (b.cancelledAt ?? 0) - (a.cancelledAt ?? 0));
  return result;
};

// the pending tasks of the same location together, so one trip carries every balloon owed to that table; the groups
// are ordered by their oldest task
export const groupTasksByLocation = (tasks: ContestStaffTaskResponseDto[]): StaffTaskLocationGroup[] => {
  const groups = new Map<string, ContestStaffTaskResponseDto[]>();
  for (const task of [ ...tasks ].sort(compareStaffTasks)) {
    const location = task.location?.trim() || '';
    if (!groups.has(location)) {
      groups.set(location, []);
    }
    groups.get(location)!.push(task);
  }
  return Array.from(groups, ([ location, tasks ]) => ({ location, tasks }));
};

// the tasks that need someone to act: the pending ones and the delivered balloons that must be retrieved
export const countAttentionTasks = (tasks: ContestStaffTaskResponseDto[]) => {
  return tasks.filter(task => task.status === ContestStaffTaskStatus.PENDING || (task.status === ContestStaffTaskStatus.DONE && task.flags?.retrieveBalloon)).length;
};

export const formatWaitingTime = (fromTimestamp: number, now: number) => {
  const seconds = Math.max(0, Math.floor((now - fromTimestamp) / 1000));
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

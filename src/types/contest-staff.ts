// Contest staff task queue (balloons, print requests), see https://github.com/juki-team/judge-ui/issues/10
// These types are not in @juki-team/commons yet: once they are published there, import them from @juki-team/commons instead.
// The responses are of GET /contest/:key/staff/tasks and POST /contest/:key/staff/tasks/:taskKey/:action (juki-service).

import type { ContestTab, UserOrganizationBasicInfoResponseDto } from './commons';

// not in the ContestTab enum of base-ui yet
export const CONTEST_STAFF_TAB = 'staff' as ContestTab;

export const ContestStaffTaskType = {
  BALLOON: 'BALLOON',
  PRINT: 'PRINT',
} as const;

export type ContestStaffTaskType = (typeof ContestStaffTaskType)[keyof typeof ContestStaffTaskType];

export const ContestStaffTaskStatus = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  CANCELLED: 'CANCELLED',
} as const;

export type ContestStaffTaskStatus = (typeof ContestStaffTaskStatus)[keyof typeof ContestStaffTaskStatus];

export const ContestStaffTaskAction = {
  TAKE: 'take',
  RELEASE: 'release',
  COMPLETE: 'complete',
  CANCEL: 'cancel',
  REOPEN: 'reopen',
} as const;

export type ContestStaffTaskAction = (typeof ContestStaffTaskAction)[keyof typeof ContestStaffTaskAction];

export type ContestStaffTaskBalloonDetails = {
  problemKey: string,
  // snapshot taken when the task was created: a DONE task keeps the color actually delivered
  problemIndex: string,
  color: string,
  colorName: string,
  // set when an admin changed the color of the problem after the task was created (pending tasks follow the change)
  previousColor?: { color: string, colorName: string } | null,
  firstSolve: boolean,
  submissionId: string,
  submittedAt: number,
};

export type ContestStaffTaskPrintDetails = {
  fileName: string,
  pages: number,
};

export type ContestStaffTaskFlags = {
  // the AC was lost (rejudge) after the balloon was delivered
  retrieveBalloon: boolean,
  // the first solve of the problem moved to another participant after a rejudge
  firstSolveMoved: boolean,
};

type ContestStaffTaskBase = {
  key: string,
  status: ContestStaffTaskStatus,
  participant: UserOrganizationBasicInfoResponseDto,
  // free text of the per-contest participant data, e.g. "Table 12" or "Lab 2 – 12"
  location: string,
  createdAt: number,
  takenAt: number | null,
  // the staff account that took the task
  assignedTo: UserOrganizationBasicInfoResponseDto | null,
  // optional free text: the physical person carrying the task out
  runner: string,
  completedAt: number | null,
  completedBy: UserOrganizationBasicInfoResponseDto | null,
  cancelledAt: number | null,
  flags: ContestStaffTaskFlags,
};

export type ContestStaffTaskBalloonResponseDto = ContestStaffTaskBase & {
  type: typeof ContestStaffTaskType.BALLOON,
  details: ContestStaffTaskBalloonDetails,
};

export type ContestStaffTaskPrintResponseDto = ContestStaffTaskBase & {
  type: typeof ContestStaffTaskType.PRINT,
  details: ContestStaffTaskPrintDetails,
};

export type ContestStaffTaskResponseDto = ContestStaffTaskBalloonResponseDto | ContestStaffTaskPrintResponseDto;

export type ContestStaffTaskActionDto = {
  // only for the take action
  runner?: string,
};

// the new fields of the contest settings, problems and user (optional until the API sends them)
export type ContestStaffSettings = {
  staffEnabled?: boolean,
  balloonsEnabled?: boolean,
};

export type ContestStaffProblemFields = {
  colorName?: string,
};

export type ContestStaffUserFields = {
  isStaff?: boolean,
};

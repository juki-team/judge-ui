import { ContestsTab, EntityState } from 'types';
import {
  ContestDataResponseDto,
  EntityOrganizationSummaryListResponseDto,
  EntityMembersResponseDto,
  ProblemJudgeSummaryListResponseDto,
  UpsertContestProblemDto,
} from './commons';
import type { ContestStaffProblemFields, ContestStaffSettings } from './contest-staff';
import { UpsertContestDto } from './index';

export type UpsertContestProblemDtoUI = UpsertContestProblemDto & {
  name: string,
  judge: ProblemJudgeSummaryListResponseDto,
  tags: string[],
  organization: EntityOrganizationSummaryListResponseDto,
} & ContestStaffProblemFields;

export interface UpsertContestDtoUI extends Omit<UpsertContestDto, 'members' | 'settings'> {
  settings: UpsertContestDto['settings'] & ContestStaffSettings,
  owner: ContestDataResponseDto['owner'],
  members: EntityMembersResponseDto,
  problems: { [key: string]: UpsertContestProblemDtoUI },
  state: EntityState,
}

export enum ContestTemplate {
  CLASSIC = 'CLASSIC',
  ENDLESS = 'ENDLESS',
  GLOBAL = 'GLOBAL',
  CUSTOMIZED = 'CUSTOMIZED',
}

/**
 * Tab of the contests page with the contests in upsolving period (ended, with upsolving enabled): they never close, so
 * they would fill the classic tab. Only judge-ui has it, ContestsTab of base-ui has no value for it yet.
 */
export const CONTESTS_TAB_UPSOLVING = 'upsolving' as ContestsTab;

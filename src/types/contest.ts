import { ContestsTab, EntityState } from 'types';
import {
  ContestDataResponseDto,
  EntityOrganizationSummaryListResponseDto,
  EntityMembersResponseDto,
  ProblemJudgeSummaryListResponseDto,
  UpsertContestProblemDto,
  DocumentMemberResponseDto,
} from './commons';
import { UpsertContestDto } from './index';

export type UpsertContestProblemDtoUI = UpsertContestProblemDto & {
  name: string,
  judge: ProblemJudgeSummaryListResponseDto,
  tags: string[],
  organization: EntityOrganizationSummaryListResponseDto,
};

export interface UpsertContestDtoUI extends Omit<UpsertContestDto, 'members' | 'staff'> {
  owner: ContestDataResponseDto['owner'],
  members: EntityMembersResponseDto,
  // the staff of the contest (runners) by user key; missing: not loaded, the save leaves it unchanged
  staff?: { [key: string]: DocumentMemberResponseDto },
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

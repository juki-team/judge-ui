// Contest staff task queue (balloons, print requests), see https://github.com/juki-team/judge-ui/issues/10
// GET /contest/:key/staff/tasks, POST /contest/:key/staff/tasks/:taskKey/:action, PUT /contest/:key/participants/locations

export { ContestStaffTaskAction, ContestStaffTaskStatus, ContestStaffTaskType } from '@juki-team/commons';

export type {
  ContestParticipantData,
  ContestParticipantsLocationsResponseDto,
  ContestStaffTaskActionDto,
  ContestStaffTaskBalloonResponseDto,
  ContestStaffTaskPrintResponseDto,
  ContestStaffTaskResponseDto,
  SubscribeContestStaffTasksWebSocketEventDto,
  UpsertContestParticipantsLocationsDto,
} from '@juki-team/commons';

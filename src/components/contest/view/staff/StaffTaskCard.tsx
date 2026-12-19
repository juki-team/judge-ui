'use client';

import { BalloonIcon, ButtonLoader, LocationOnIcon, ScheduleIcon, T, TrophyIcon, WarningIcon } from 'components';
import { classNames } from 'helpers';
import { useDateFormat } from 'hooks';
import { Status } from 'types';
import { formatWaitingTime } from './helpers';
import {
  ContestStaffTaskAction,
  ContestStaffTaskStatus,
  ContestStaffTaskType,
  type ContestStaffTaskResponseDto,
} from 'types';

export type StaffTaskActionHandler = (
  task: ContestStaffTaskResponseDto,
  action: ContestStaffTaskAction,
  setLoaderStatus: (status: Status) => void,
) => Promise<void>;

type StaffTaskCardProps = {
  task: ContestStaffTaskResponseDto,
  now: number,
  isJudge: boolean,
  userNickname: string,
  onAction: StaffTaskActionHandler,
  // the color the problem has now, to warn when it changed after the task was created
  currentColor?: { color: string, colorName: string },
};

export const StaffBalloon = ({ color, size }: { color: string, size?: 'small' | 'regular' | 'large' }) => (
  // the outline keeps the white and black balloons visible on the light and dark themes
  <div className="jk-row staff-balloon" style={{ color }}>
    <BalloonIcon size={size} />
  </div>
);

export const StaffTaskCard = ({ task, now, isJudge, userNickname, onAction, currentColor }: StaffTaskCardProps) => {

  const { dtf } = useDateFormat();
  const isMine = task.assignedTo?.nickname === userNickname;
  const isBalloon = task.type === ContestStaffTaskType.BALLOON;
  // a pending task follows the current color of the problem, a finished one keeps the color actually delivered
  const followsCurrentColor = isBalloon && !!currentColor
    && (task.status === ContestStaffTaskStatus.PENDING || task.status === ContestStaffTaskStatus.IN_PROGRESS);
  const color = isBalloon ? (followsCurrentColor ? currentColor!.color : task.details.color) : '';
  const colorName = isBalloon ? (followsCurrentColor ? currentColor!.colorName : task.details.colorName) : '';
  const colorChanged = isBalloon && (
    !!task.details.previousColor || (followsCurrentColor && currentColor!.color.toLowerCase() !== task.details.color.toLowerCase())
  );
  const waitingFrom = task.status === ContestStaffTaskStatus.IN_PROGRESS ? (task.takenAt ?? task.createdAt) : task.createdAt;

  const actionButton = (action: ContestStaffTaskAction, label: string, type: 'primary' | 'secondary' = 'secondary') => (
    <ButtonLoader
      key={action}
      size="small"
      type={type}
      onClick={(setLoaderStatus) => onAction(task, action, setLoaderStatus)}
    >
      <T className="tt-se">{label}</T>
    </ButtonLoader>
  );

  const actions = [];
  switch (task.status) {
    case ContestStaffTaskStatus.PENDING:
      actions.push(actionButton(ContestStaffTaskAction.TAKE, 'take', 'primary'));
      if (isJudge) {
        actions.push(actionButton(ContestStaffTaskAction.CANCEL, 'cancel'));
      }
      break;
    case ContestStaffTaskStatus.IN_PROGRESS:
      if (isMine || isJudge) {
        actions.push(actionButton(ContestStaffTaskAction.COMPLETE, 'done', 'primary'));
        actions.push(actionButton(ContestStaffTaskAction.RELEASE, 'release'));
      }
      if (isJudge) {
        actions.push(actionButton(ContestStaffTaskAction.CANCEL, 'cancel'));
      }
      break;
    case ContestStaffTaskStatus.CANCELLED:
      if (isJudge) {
        actions.push(actionButton(ContestStaffTaskAction.REOPEN, 'reopen'));
      }
      break;
    default:
  }

  return (
    <div
      className={classNames('jk-col gap-xsm stretch bc-we jk-br-ie jk-pg-sm staff-task-card', {
        'staff-task-first-solve': isBalloon && task.details.firstSolve,
        'staff-task-mine': isMine,
      })}
      data-testid={`staff-task-${task.key}`}
    >
      {/* the runner looks for a table, not for a nickname: the location goes first and largest */}
      <div className="jk-row gap nowrap left">
        <LocationOnIcon className="cr-py" />
        {task.location
          ? <div className="fw-bd tx-xl staff-task-location">{task.location}</div>
          : <T className="tt-se fw-bd tx-l cr-er">no location</T>}
      </div>
      <div className="jk-row gap nowrap left">
        {isBalloon ? (
          <>
            <StaffBalloon color={color} />
            <div className="jk-col left gap-xsm">
              <div className="fw-bd tx-l">
                {colorName || <T className="tt-se cr-er">color without name</T>}
              </div>
              <div className="jk-row gap left tx-s">
                <T className="tt-se">problem</T>
                <span className="fw-bd">{task.details.problemIndex}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="jk-col left gap-xsm">
            <T className="tt-se fw-bd tx-l">print</T>
            <div className="tx-s">{task.details.fileName} · {task.details.pages} <T>pages</T></div>
          </div>
        )}
      </div>
      <div className="jk-row gap left tx-s">
        <span className="fw-bd">{task.participant.nickname}</span>
        {isBalloon && (
          // only the id and time as text: the staff must not open the source code
          <span className="cr-g3" style={{ fontFamily: 'monospace' }}>
            #{task.details.submissionId} · {dtf(task.details.submittedAt)}
          </span>
        )}
      </div>
      <div className="jk-row gap left">
        {isBalloon && task.details.firstSolve && (
          <div className="jk-tag bc-io jk-row gap-xsm"><TrophyIcon size="tiny" /><T className="tt-se">first solve</T></div>
        )}
        {colorChanged && (
          <div className="jk-tag bc-wg jk-row gap-xsm">
            <WarningIcon size="tiny" />
            <T className="tt-se">color changed</T>
            {task.details.previousColor?.colorName && <span>({task.details.previousColor.colorName} →)</span>}
          </div>
        )}
        {task.flags?.retrieveBalloon && (
          <div className="jk-tag bc-er cr-we jk-row gap-xsm"><WarningIcon size="tiny" /><T className="tt-se">retrieve balloon</T></div>
        )}
        {task.flags?.firstSolveMoved && (
          <div className="jk-tag bc-er cr-we jk-row gap-xsm"><WarningIcon size="tiny" /><T className="tt-se">first solve moved</T></div>
        )}
      </div>
      <div className="jk-row gap left tx-s cr-g3">
        {(task.status === ContestStaffTaskStatus.PENDING || task.status === ContestStaffTaskStatus.IN_PROGRESS) && (
          <div className="jk-row gap-xsm" data-tooltip-id="jk-tooltip" data-tooltip-content={dtf(waitingFrom)}>
            <ScheduleIcon size="tiny" />
            {formatWaitingTime(waitingFrom, now)}
          </div>
        )}
        {task.assignedTo && task.status === ContestStaffTaskStatus.IN_PROGRESS && (
          <div className="jk-row gap-xsm">
            <T className="tt-se">taken by</T>
            <span className="fw-bd">{task.assignedTo.nickname}</span>
            {task.runner && <span>({task.runner})</span>}
          </div>
        )}
        {task.status === ContestStaffTaskStatus.DONE && (
          <div className="jk-row gap-xsm">
            <T className="tt-se">delivered by</T>
            <span className="fw-bd">{task.runner || task.completedBy?.nickname || task.assignedTo?.nickname}</span>
            {task.completedAt && <span>· {dtf(task.completedAt)}</span>}
          </div>
        )}
      </div>
      {!!actions.length && <div className="jk-row gap right">{actions}</div>}
    </div>
  );
};

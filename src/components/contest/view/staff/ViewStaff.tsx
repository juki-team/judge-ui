'use client';

import { Button, ButtonLoader, Input, InputSelect, InputToggle, Modal, SpinIcon, T, WarningIcon } from 'components';
import { jukiApiManager } from 'config';
import { authorizedRequest, classNames, cleanRequest, isContestStaffTasksChangesWebSocketResponseEventDto } from 'helpers';
import {
  useEffect,
  useFetcher,
  useJukiNotification,
  useMemo,
  useRef,
  useSoundStore,
  useState,
  useSubscribe,
  useUserStore,
} from 'hooks';
import {
  ContentResponseType,
  ContentsResponseType,
  Status,
  SubscribeContestStaffTasksWebSocketEventDto,
  WebSocketSubscriptionEvent,
} from 'types';
import type { ContestDataUI } from '../types';
import { useLastSuccessfulResponse } from '../useContestData';
import {
  countAttentionTasks,
  filterStaffTasks,
  getParticipantsWithoutLocation,
  getProblemColorName,
  getStaffSettings,
  groupTasksByLocation,
  type StaffTaskFilters,
  tasksByStatus,
} from './helpers';
import { type StaffTaskActionHandler, StaffTaskCard } from './StaffTaskCard';
import {
  ContestStaffTaskAction,
  type ContestStaffTaskActionDto,
  type ContestStaffTaskResponseDto,
  ContestStaffTaskStatus,
  ContestStaffTaskType,
} from 'types';

// the queue is also refreshed on every change of the queue (the staff channel of the contest: a new task, taken...)
const STAFF_TASKS_REFRESH_INTERVAL = 10_000;
const WAITING_TIME_TICK = 15_000;

const STATUS_COLUMNS: { status: ContestStaffTaskStatus, label: string }[] = [
  { status: ContestStaffTaskStatus.PENDING, label: 'pending' },
  { status: ContestStaffTaskStatus.IN_PROGRESS, label: 'in progress' },
  { status: ContestStaffTaskStatus.DONE, label: 'done' },
];

export const ViewStaff = ({ contest }: { contest: ContestDataUI }) => {

  const { isAdministrator, isManager } = contest.user;
  const isJudge = isAdministrator || isManager;
  const userNickname = useUserStore(state => state.user.nickname);
  const { notifyResponse } = useJukiNotification();
  const { balloonsEnabled } = getStaffSettings(contest);

  const [ filters, setFilters ] = useState<StaffTaskFilters>({ type: '', onlyMine: false });
  const [ groupByLocation, setGroupByLocation ] = useState(true);
  const [ showCancelled, setShowCancelled ] = useState(false);
  const [ takingTask, setTakingTask ] = useState<ContestStaffTaskResponseDto | null>(null);
  const [ runner, setRunner ] = useState('');
  const [ now, setNow ] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), WAITING_TIME_TICK);
    return () => clearInterval(interval);
  }, []);

  const { data: fetchedData, isLoading, mutate } = useFetcher<ContentsResponseType<ContestStaffTaskResponseDto>>(
    jukiApiManager.API_V2.contest.staff.getTasks({ params: { key: contest.key } }).url,
    { refreshInterval: STAFF_TASKS_REFRESH_INTERVAL },
  );
  const data = useLastSuccessfulResponse(fetchedData);
  const tasks = useMemo(() => data?.success ? data.contents : [], [ data ]);

  // a bell when a task needs someone (a new pending one, a released one, a balloon to retrieve), never on the first load
  const playBell = useSoundStore(store => store.playBell);
  const [ soundEnabled, setSoundEnabled ] = useState(true);
  const attentionKeysRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data?.success) {
      return;
    }
    const attentionKeys = new Set(tasks
      .filter(task => task.status === ContestStaffTaskStatus.PENDING
        || (task.status === ContestStaffTaskStatus.DONE && task.flags?.retrieveBalloon))
      .map(task => `${task.key}:${task.status}`));
    const previousKeys = attentionKeysRef.current;
    attentionKeysRef.current = attentionKeys;
    if (previousKeys && soundEnabled && [ ...attentionKeys ].some(key => !previousKeys.has(key))) {
      void playBell();
    }
  }, [ data, tasks, soundEnabled, playBell ]);

  const event: Omit<SubscribeContestStaffTasksWebSocketEventDto, 'clientId'> = {
    event: WebSocketSubscriptionEvent.SUBSCRIBE_CONTEST_STAFF_TASKS,
    contestKey: contest.key,
  };
  useSubscribe(event, (response) => {
    if (isContestStaffTasksChangesWebSocketResponseEventDto(response)) {
      void mutate();
    }
  });

  // the current color of every problem: the pending tasks follow a color change of the problem
  const currentColors = useMemo(() => {
    const colors: Record<string, { color: string, colorName: string }> = {};
    for (const problem of Object.values(contest.problems)) {
      colors[problem.key] = { color: problem.color, colorName: getProblemColorName(problem) };
    }
    return colors;
  }, [ contest.problems ]);

  const problemsWithoutColorName = useMemo(() => Object.values(contest.problems)
    .filter(problem => !getProblemColorName(problem))
    .sort((a, b) => a.index.localeCompare(b.index)), [ contest.problems ]);

  const participantsWithoutLocation = useMemo(() => getParticipantsWithoutLocation(contest), [ contest ]);

  const filteredTasks = useMemo(() => filterStaffTasks(tasks, filters, userNickname), [ tasks, filters, userNickname ]);
  const columns = useMemo(() => tasksByStatus(filteredTasks), [ filteredTasks ]);
  const attentionCount = countAttentionTasks(tasks);

  const sendAction = async (
    task: ContestStaffTaskResponseDto,
    action: ContestStaffTaskAction,
    setLoaderStatus: (status: Status) => void,
    body: ContestStaffTaskActionDto = {},
  ) => {
    setLoaderStatus(Status.LOADING);
    const { url, ...options } = jukiApiManager.API_V2.contest.staff.applyTaskAction({
      params: { key: contest.key, taskKey: task.key, action },
      body,
    });
    const response = cleanRequest<ContentResponseType<ContestStaffTaskResponseDto>>(await authorizedRequest(url, options));
    // on a conflict (another staff member took the task first) the API answers with an error: the queue is reloaded
    // anyway to show the current state
    const success = notifyResponse(response, setLoaderStatus);
    await mutate();
    if (success) {
      setLoaderStatus(Status.SUCCESS);
    }
  };

  const onAction: StaffTaskActionHandler = async (task, action, setLoaderStatus) => {
    if (action === ContestStaffTaskAction.TAKE) {
      // the physical runner is asked before taking the task
      setTakingTask(task);
      return;
    }
    await sendAction(task, action, setLoaderStatus);
  };

  const renderTasks = (status: ContestStaffTaskStatus, tasks: ContestStaffTaskResponseDto[]) => {
    if (!tasks.length) {
      return <T className="tt-se tx-s cr-g3 jk-pg-sm">no tasks</T>;
    }
    const card = (task: ContestStaffTaskResponseDto) => (
      <StaffTaskCard
        key={task.key}
        task={task}
        now={now}
        isJudge={isJudge}
        userNickname={userNickname}
        onAction={onAction}
        currentColor={task.type === ContestStaffTaskType.BALLOON ? currentColors[task.details.problemKey] : undefined}
      />
    );
    if (groupByLocation && status === ContestStaffTaskStatus.PENDING) {
      return groupTasksByLocation(tasks).map(({ location, tasks }) => (
        <div key={location} className="jk-col gap-xsm stretch jk-br-ie jk-pg-xsm bc-hl">
          {tasks.length > 1 && (
            <div className="jk-row gap left tx-s fw-bd">
              {location || <T className="tt-se">no location</T>}
              <span>·</span>
              {tasks.length}&nbsp;<T>tasks</T>
            </div>
          )}
          {tasks.map(card)}
        </div>
      ));
    }
    return tasks.map(card);
  };

  return (
    <div className="jk-col gap stretch top jk-pg-sm">
      {isJudge && !balloonsEnabled && (
        <div className="jk-row gap left nowrap bc-we jk-br-ie jk-pg-sm">
          <WarningIcon className="cr-wg" />
          <T className="tt-se">the balloons are disabled for this contest, no balloon task will be created</T>
        </div>
      )}
      {isJudge && balloonsEnabled && !!problemsWithoutColorName.length && (
        <div className="jk-row gap left nowrap bc-we jk-br-ie jk-pg-sm">
          <WarningIcon className="cr-wg" />
          <T className="tt-se">problems without a color name</T>:
          <span className="fw-bd">{problemsWithoutColorName.map(problem => problem.index).join(', ')}</span>
        </div>
      )}
      {isJudge && balloonsEnabled && !!participantsWithoutLocation.length && (
        <div className="jk-row gap left bc-we jk-br-ie jk-pg-sm">
          <WarningIcon className="cr-wg" />
          <T className="tt-se">participants without a location (set them on the members tab)</T>:
          <span className="fw-bd">{participantsWithoutLocation.join(', ')}</span>
        </div>
      )}
      <div className="jk-row gap left bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row gap nowrap">
          <T className="tt-se fw-bd">type</T>:
          <InputSelect
            options={[
              { value: '', label: <T className="tt-se">all</T> },
              { value: ContestStaffTaskType.BALLOON, label: <T className="tt-se">balloons</T> },
              { value: ContestStaffTaskType.PRINT, label: <T className="tt-se">prints</T> },
            ]}
            selectedOption={{ value: filters.type }}
            onChange={({ value }) => setFilters(prev => ({ ...prev, type: value as StaffTaskFilters['type'] }))}
          />
        </div>
        <InputToggle
          size="small"
          checked={filters.onlyMine}
          onChange={onlyMine => setFilters(prev => ({ ...prev, onlyMine }))}
          leftLabel={<T className={classNames('tt-se', { 'fw-bd': !filters.onlyMine })}>all</T>}
          rightLabel={<T className={classNames('tt-se', { 'fw-bd': filters.onlyMine })}>assigned to me</T>}
        />
        <InputToggle
          size="small"
          checked={soundEnabled}
          onChange={setSoundEnabled}
          rightLabel={<T className={classNames('tt-se', { 'fw-bd': soundEnabled })}>sound on new tasks</T>}
        />
        <InputToggle
          size="small"
          checked={groupByLocation}
          onChange={setGroupByLocation}
          rightLabel={<T className={classNames('tt-se', { 'fw-bd': groupByLocation })}>group by location</T>}
        />
        {isJudge && (
          <InputToggle
            size="small"
            checked={showCancelled}
            onChange={setShowCancelled}
            rightLabel={<T className={classNames('tt-se', { 'fw-bd': showCancelled })}>show cancelled</T>}
          />
        )}
        <div className="jk-row gap right flex-1">
          {isLoading && <SpinIcon size="small" />}
          <div className={classNames('jk-tag', { 'bc-er cr-we': !!attentionCount })}>
            {attentionCount}&nbsp;<T>need attention</T>
          </div>
        </div>
      </div>
      <div className="staff-task-columns">
        {[
          ...STATUS_COLUMNS,
          ...(isJudge && showCancelled ? [ { status: ContestStaffTaskStatus.CANCELLED, label: 'cancelled' } ] : []),
        ].map(({ status, label }) => (
          <div key={status} className="jk-col gap stretch top">
            <div className="jk-row gap left">
              <T className="tt-se fw-bd tx-l">{label}</T>
              <div className="jk-tag bc-hl">{columns[status].length}</div>
            </div>
            {renderTasks(status, columns[status])}
          </div>
        ))}
      </div>
      {takingTask && (
        <Modal isOpen onClose={() => setTakingTask(null)} closeIcon>
          <div className="jk-pg-md jk-col gap stretch">
            <h3><T className="tt-se">take task</T></h3>
            <div className="jk-row gap left">
              <T className="tt-se">location</T>:
              <span className="fw-bd">{takingTask.location || '-'}</span>
            </div>
            <div className="jk-form-item">
              <Input
                label={<T className="tt-se">runner (optional)</T>}
                labelPlacement="top"
                value={runner}
                onChange={setRunner}
                expand
              />
            </div>
            <div className="jk-row right gap">
              <Button type="secondary" onClick={() => setTakingTask(null)}><T>cancel</T></Button>
              <ButtonLoader
                onClick={async (setLoaderStatus) => {
                  await sendAction(takingTask, ContestStaffTaskAction.TAKE, setLoaderStatus, { runner: runner.trim() });
                  setTakingTask(null);
                }}
              >
                <T className="tt-se">take</T>
              </ButtonLoader>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

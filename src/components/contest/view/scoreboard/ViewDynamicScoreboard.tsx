'use client';

import { Button, ButtonLoader, DataViewer, FullscreenExitIcon, FullscreenIcon, T, TimerDisplay } from 'components';
import { jukiApiManager } from 'config';
import { DEFAULT_DATA_VIEWER_PROPS } from 'config/constants';
import { authorizedRequest, cleanRequest, getUserKey } from 'helpers';
import { useDataViewerRequester, useFetcher, useI18nStore, useJukiNotification, usePageStore, useUIStore } from 'hooks';
import { useEffect, useMemo, useState } from 'react';
import {
  ContentResponseType,
  ContentsResponseType,
  ContestDataResponseDto,
  DataViewerHeadersType,
  QueryParam,
  ScoreboardResponseDto,
  Status,
} from 'types';
import { ScoreboardResponseDtoFocus, ScoreboardResponseDtoUI } from '../types';
import { getNicknameColumn, getPointsColumn, getPositionColumn, getProblemScoreboardColumn } from './columns';
import { FullScreenScoreboard } from './FullScreenScoreboard';

interface ViewDynamicScoreboardProps {
  contest: ContestDataResponseDto,
  onClose: () => void,
  reloadContest: () => Promise<void>,
}

const getKeyUser = (user: ScoreboardResponseDtoFocus['user']) => {
  return getUserKey(user.nickname, user.organization.key);
};

export const ViewDynamicScoreboard = ({ contest, onClose, reloadContest }: ViewDynamicScoreboardProps) => {
  
  const contestKey = contest.key;
  const { Link } = useUIStore(store => store.components);
  const viewPortScreen = usePageStore(store => store.viewPort.screen);
  const [ fullscreen, setFullscreen ] = useState(false);
  const t = useI18nStore(state => state.i18n.t);
  const {
    data: responseScoreboardFinal,
    // request: requestScoreboardFinal,
    // isLoading: isLoadingScoreboardFinal,
    // reload: reloadScoreboardFinal,
  } = useFetcher<ContentsResponseType<ScoreboardResponseDto>>(jukiApiManager.API_V2.contest.getScoreboardList({ params: { key: contest?.key, unfrozen: true, official: true } }).url);
  const scoreboardResponseFinal: ScoreboardResponseDto[] = useMemo(() => (responseScoreboardFinal?.success ? responseScoreboardFinal.contents : []), [ responseScoreboardFinal ]);
  const columns: DataViewerHeadersType<ScoreboardResponseDtoUI>[] = useMemo(() => {
    const base: DataViewerHeadersType<ScoreboardResponseDtoUI>[] = [
      getPositionColumn(),
      getNicknameColumn(viewPortScreen),
      getPointsColumn(viewPortScreen, contest.isEndless),
    ];
    
    if (contest?.problems) {
      for (const problem of Object.values(contest?.problems)) {
        base.push(getProblemScoreboardColumn(Link, contestKey as string, contest.isEndless, problem, t));
      }
    }
    return base;
  }, [ viewPortScreen, contest.isEndless, contest?.problems, Link, contestKey, t ]);
  
  const {
    data: response,
    request,
    setLoaderStatusRef,
  } = useDataViewerRequester<ContentResponseType<{ content: ScoreboardResponseDto[], timestamp: number }[]>>(
    () => jukiApiManager.API_V2.contest.getScoreboardHistory({ params: { key: contest?.key } }).url,
  );
  const [ trigger, setTrigger ] = useState(0);
  const [ index, setIndex ] = useState(0);
  const [ data, setData ] = useState<ScoreboardResponseDtoFocus[]>([]);
  const [ timestamp, setTimestamp ] = useState(0);
  const { notifyResponse } = useJukiNotification();
  
  useEffect(() => {
    if (response?.success && response.content[index]) {
      setData(prevState => {
        const prevByUsers: { [key: string]: ScoreboardResponseDtoUI } = {};
        prevState.forEach(user => prevByUsers[getKeyUser(user.user)] = user);
        const nextBoard = (response.content[index + 1]?.content || []).map(scoreboard => {
          const finalUserScoreboard = scoreboardResponseFinal.find(s =>
            getKeyUser(s.user) === getKeyUser(scoreboard.user),
          );
          const focus: ScoreboardResponseDtoFocus['focus'] = [];
          const diff: ScoreboardResponseDtoFocus['diff'] = [];
          const problemKeys = new Set([ ...Object.keys(scoreboard.problems), ...Object.keys(finalUserScoreboard?.problems ?? {}) ]);
          for (const problemKey of Array.from(problemKeys)) {
            const problem = scoreboard.problems[problemKey];
            if (JSON.stringify(problem) !== JSON.stringify(prevByUsers[getKeyUser(scoreboard.user)]?.problems[problemKey])) {
              focus.push({ problemKey, success: problem?.success || false, points: problem?.points || 0 });
            }
            const finalProblem = finalUserScoreboard?.problems[problemKey];
            if (JSON.stringify(Object.entries(problem || {}).sort()) !== JSON.stringify(Object.entries(finalProblem || {}).sort())) {
              diff.push({
                problemKey,
                pendingAttempts: (finalProblem?.attempts ?? 0) - (problem?.attempts ?? 0),
                focus: false,
              });
            }
          }
          return {
            ...scoreboard,
            focus,
            diff,
          };
        });
        return response.content[index].content.map(scoreboard => {
          const finalUserScoreboard = scoreboardResponseFinal.find(s =>
            getKeyUser(s.user) === getKeyUser(scoreboard.user),
          );
          const focus: ScoreboardResponseDtoFocus['focus'] = [];
          const diff: ScoreboardResponseDtoFocus['diff'] = [];
          const problemKeys = new Set([ ...Object.keys(scoreboard.problems), ...Object.keys(finalUserScoreboard?.problems ?? {}) ]);
          for (const problemKey of Array.from(problemKeys)) {
            const problem = scoreboard.problems[problemKey];
            if (JSON.stringify(problem) !== JSON.stringify(prevByUsers[getKeyUser(scoreboard.user)]?.problems[problemKey])) {
              focus.push({ problemKey, success: problem?.success || false, points: problem?.points || 0 });
            }
            const finalProblem = finalUserScoreboard?.problems[problemKey];
            if (JSON.stringify(Object.entries(problem || {}).sort()) !== JSON.stringify(Object.entries(finalProblem || {}).sort())) {
              const currentDiff = {
                problemKey,
                pendingAttempts: (finalProblem?.attempts ?? 0) - (problem?.attempts ?? 0),
                focus: false,
              };
              const nextFocus = nextBoard.find(b => getKeyUser(b.user) === getKeyUser(scoreboard.user))?.focus?.find(d => d.problemKey === problemKey);
              diff.push({
                ...currentDiff,
                focus: !!nextFocus,
              });
            }
          }
          return {
            ...scoreboard,
            focus,
            diff,
            official: true,
          };
        });
      });
      setTimestamp(response.content[index].timestamp);
    }
  }, [ index, response, scoreboardResponseFinal ]);
  const max = (response?.success ? response.content : []).length - 1;
  
  const currentTimestamp = timestamp - contest.settings.startsAt;
  
  const extraNodes = useMemo(() => [
    <Button key="exit" onClick={onClose} size="tiny">
      <T className="tt-se">exit</T>
    </Button>,
    <div
      data-tooltip-id="jk-tooltip"
      data-tooltip-content={fullscreen ? 'exit full screen' : 'go to fullscreen'}
      data-tooltip-t-class-name="ws-np"
      className="jk-row"
      key="fullscreen"
    >
      {fullscreen
        ?
        <FullscreenExitIcon className="clickable jk-br-ie" onClick={() => setFullscreen(prevState => !prevState)} />
        : <FullscreenIcon className="clickable jk-br-ie" onClick={() => setFullscreen(prevState => !prevState)} />}
    </div>,
    <div className="jk-row gap" key="buttons">
      <Button size="tiny" type="secondary" onClick={() => setIndex(0)}>
        <T className="tt-se">start</T>
      </Button>
      <Button size="tiny" onClick={() => setIndex(prevState => Math.max(prevState - 1, 0))}>
        <T className="tt-se">back</T>
      </Button>
      <Button size="tiny" onClick={() => setIndex(prevState => Math.min(prevState + 1, max))}>
        <T className="tt-se">next</T>
      </Button>
      <Button size="tiny" type="secondary" onClick={() => setIndex(max)}>
        <T className="tt-se">end</T>
      </Button>
    </div>,
    <div key="date" className="tx-s">
      <TimerDisplay
        counter={currentTimestamp}
        type="hours-minutes"
        literal
      />
    </div>,
    <ButtonLoader
      key="recalculate"
      size="tiny"
      onClick={async (setLoaderStatus) => {
        setLoaderStatus(Status.LOADING);
        const { url, ...options } = jukiApiManager.API_V2.contest.recalculateScoreboardHistory({ params: { key: contest?.key } });
        const response = cleanRequest<ContentResponseType<string>>(await authorizedRequest(url, options));
        if (notifyResponse(response, setLoaderStatus)) {
          setTrigger(Date.now());
        }
      }}
    >
      <T className="tt-se">recalculate</T>
    </ButtonLoader>,
  ], [ contest?.key, currentTimestamp, fullscreen, max, notifyResponse, onClose ]);
  
  const score = (
    <DataViewer<ScoreboardResponseDtoFocus>
      headers={columns}
      data={data}
      rows={{ height: 68 }}
      requestRef={request}
      name={QueryParam.SCOREBOARD_TABLE}
      extraNodes={extraNodes}
      cardsView={false}
      setLoaderStatusRef={setLoaderStatusRef}
      className="contest-scoreboard"
      getRecordKey={({ data, index }) => getKeyUser(data?.[index]?.user)}
      deps={[ trigger ]}
      {...DEFAULT_DATA_VIEWER_PROPS}
    />
  );
  
  if (fullscreen) {
    return (
      <FullScreenScoreboard contest={contest} reloadContest={reloadContest}>
        {score}
      </FullScreenScoreboard>
    );
  }
  
  return score;
};

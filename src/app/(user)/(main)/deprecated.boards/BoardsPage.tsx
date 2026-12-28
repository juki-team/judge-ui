'use client';

import { Button, DataViewer, T, TwoContentLayout } from 'components';
import { jukiApiManager, jukiAppRoutes } from 'config';
import { DEFAULT_DATA_VIEWER_PROPS, ROUTES } from 'config/constants';
import { toFilterUrl } from 'helpers';
import {
  useDataViewerRequester,
  useFetcher,
  useI18nStore,
  useMemo,
  usePageStore,
  useRouterStore,
  useTrackLastPath,
  useUIStore,
  useUserStore,
} from 'hooks';
import { CSSProperties } from 'react';
import {
  ContentResponseType,
  ContentsResponseType,
  ContestDataResponseDto,
  ContestSummaryListResponseDto,
  DataViewerHeadersType,
  EntityState,
  LastPathKey,
  QueryParam,
  ScoreboardResponseDto,
  TabsType,
} from 'types';
import {
  getNicknameColumn,
  getPointsColumn,
  getPositionColumn,
  getProblemScoreboardColumn,
} from '../../../../components/contest/view/scoreboard/columns';
import { ScoreboardResponseDtoUI } from '../../../../components/contest/view/types';

const Scoreboard = ({ contest }: { contest: ContestSummaryListResponseDto }) => {
  
  const { data: contestResponse } = useFetcher<ContentResponseType<ContestDataResponseDto>>(jukiApiManager.API_V2.contest.getData({
    params: {
      key: contest.key,
    },
  }).url);
  const contestData = contestResponse?.success ? contestResponse.content : null;
  const userCanAdministrateServices = useUserStore(state => state.user.permissions.services.administrate);
  const { Link } = useUIStore(store => store.components);
  const viewPortScreen = usePageStore(store => store.viewPort.screen);
  const t = useI18nStore(state => state.i18n.t);
  const contestTags = JSON.stringify(contest.tags ?? []);
  
  const columns: DataViewerHeadersType<ScoreboardResponseDtoUI>[] = useMemo(() => {
    
    const base: DataViewerHeadersType<ScoreboardResponseDtoUI>[] = [
      getPositionColumn(),
      getNicknameColumn(viewPortScreen),
      getPointsColumn(viewPortScreen, true),
    ];
    
    const tags = JSON.parse(contestTags);
    
    for (const problem of Object.values(contestData?.problems ?? {})) {
      let group = '';
      for (const tag of problem.tags) {
        if (tags.includes(tag)) {
          group = tag;
        }
      }
      base.push({
        ...getProblemScoreboardColumn(Link, contest.key, true, problem, t),
        group,
        head: (
          <div
            data-tooltip-id="jk-tooltip"
            data-tooltip-content={`${problem.name}`}
            data-tooltip-t-class-name="ws-np"
            className="jk-col extend fw-bd is-first-accepted"
            style={{ '--balloon-color': problem.color } as CSSProperties}
          >
            <Link
              href={jukiAppRoutes.JUDGE().problems.view({ key: problem.key })}
            >
              {problem.shortname || problem.name}
            </Link>
          </div>
        ),
      });
    }
    return base;
  }, [ viewPortScreen, contestData?.problems, Link, contest.key, t, contestTags ]);
  
  const {
    data: response,
    request,
    // isLoading,
    setLoaderStatusRef,
    // reload,
    // reloadRef,
  } = useDataViewerRequester<ContentsResponseType<ScoreboardResponseDto>>(
    () => jukiApiManager.API_V2.contest.getScoreboardList({ params: { key: contest.key, unfrozen: true, official: true } }).url, { refreshInterval: 60000 },
  );
  
  const data: ScoreboardResponseDtoUI[] = useMemo(() => (response?.success ? response.contents : [])
    .map(d => ({ ...d, official: true })), [ response ]);
  
  return (
    <DataViewer<ScoreboardResponseDtoUI>
      extraNodes={userCanAdministrateServices ? [
        <Link href={jukiAppRoutes.JUDGE().contests.view({ key: contest.key })} key="edit">
          <Button size="tiny" type="secondary">
            <T className="tt-se">edit</T></Button>
        </Link>,
      ] : []}
      headers={columns}
      groups={contest.isGlobal ? contest.tags.map(tag => ({
        value: tag,
        label: <div className="jk-row fw-bd">{tag}</div>,
      })) : undefined}
      data={data}
      rowsView={viewPortScreen !== 'sm'}
      rows={{ height: 68 }}
      requestRef={request}
      name={QueryParam.RANKING_TABLE}
      setLoaderStatusRef={setLoaderStatusRef}
      cards={{ height: 240, expanded: true }}
      {...DEFAULT_DATA_VIEWER_PROPS}
    />
  );
};

export function BoardsPage() {
  
  useTrackLastPath(LastPathKey.BOARDS);
  
  const { data: globalContestsData } = useFetcher<ContentsResponseType<ContestSummaryListResponseDto>>(jukiApiManager.API_V2.contest.getSummaryList({
    params: {
      page: 1,
      pageSize: 100,
      filterUrl: toFilterUrl({
        state: EntityState.RELEASED,
        global: 'true',
      }),
    },
  }).url);
  const globalContests = globalContestsData?.success ? globalContestsData.contents : [];
  const searchParams = useRouterStore(state => state.searchParams);
  const tab = searchParams.get('tab') as string || globalContests[0]?.key || '';
  
  const tabs: TabsType<string> = {};
  
  for (const globalContest of globalContests) {
    tabs[globalContest.key] = {
      body: <Scoreboard contest={globalContest} />,
      key: globalContest.key,
      header: <div className="ws-np">{globalContest.name}</div>,
    };
  }
  
  return (
    <TwoContentLayout
      tabs={tabs}
      selectedTabKey={tab}
      getHrefOnTabChange={(value) => ROUTES.BOARDS.PAGE(value)}
    >
      <h1><T className="tt-se">boards</T></h1>
    </TwoContentLayout>
  );
}

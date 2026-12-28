'use client';

import {
  contestAccessProps,
  DocumentMembersButton,
  EditIcon,
  EditViewMembers,
  FileCopyIcon,
  LineLoader,
  ShareIcon,
  T,
  TabsInlineButton,
  TabsInlineButtonLoader,
  TwoContentLayout,
} from 'components';
import { jukiApiManager, jukiAppRoutes } from 'config';
import { LS_INITIAL_CONTEST_KEY } from 'config/constants';
import { authorizedRequest, classNames, isContestChangesWebSocketResponseEventDto, toFilterUrl, toUpsertContestDtoUI } from 'helpers';
import {
  useEffect,
  useI18nStore,
  useMemo,
  usePageStore,
  usePreload,
  useRouterStore,
  useSubscribe,
  useTrackLastPath,
  useUIStore,
  useUserStore,
} from 'hooks';
import { type CSSProperties, type ReactNode } from 'react';
import {
  ContestsTab,
  ContestTab,
  LastPathKey,
  ProfileSetting,
  Status,
  SubscribeContestChangesWebSocketEventDto,
  TabsType,
  WebSocketSubscriptionEvent,
} from 'types';
import { ViewClarifications } from './clarifications/ViewClarifications';
import { useContest } from './ContestDataProvider';
import { ContestTimeProgress } from './ContestTimeProgress';
import { ContestTimeTimer } from './ContestTimeTimer';
import { ViewEvents } from './events/ViewEvents';
import { ViewOverview } from './overview/ViewOverview';
import { ViewProblemContest } from './problem/ViewProblemContest';
import { ViewProblems } from './problems/ViewProblems';
import { ViewScoreboard } from './scoreboard/ViewScoreboard';
import { canViewStaffTab, getStaffSettings, isOnlyContestStaff } from './staff/helpers';
import { ContestParticipantsLocations } from './staff/ContestParticipantsLocations';
import { ViewStaff } from './staff/ViewStaff';
import { ViewStatistics } from './statistics/ViewStatistics';

// not in the ContestTab enum of base-ui yet
const CONTEST_STATISTICS_TAB = 'statistics' as ContestTab;
import { ViewSubmissions } from './submissions/ViewSubmissions';

export function ContestViewLayout() {
  
  useTrackLastPath(LastPathKey.SECTION_CONTEST);
  
  const { contest, isValidatingAny, isLoadingAny, reloadContest, reloadContestLive, isSuccess } = useContest();
  
  const pushRoute = useRouterStore(state => state.pushRoute);
  // only the params this view uses: any other URL change (filters, pages of the tables...) re-rendered every tab
  const contestTab = useRouterStore(state => (state.searchParams.get('tab') || ContestTab.OVERVIEW) as ContestTab);
  const problemIndex = useRouterStore(state => state.searchParams.get('subTab') || '');
  const contestKey = contest.key;
  // select the flags, not the whole viewPort object (a new one is set on every resize event)
  const isSmallScreen = usePageStore(store => store.viewPort.isSmallScreen);
  const isMediumScreen = usePageStore(store => store.viewPort.isMediumScreen);
  const isHugeScreen = usePageStore(store => store.viewPort.isHugeScreen);
  const isLargeScreen = usePageStore(store => store.viewPort.isLargeScreen);
  const Link = useUIStore(store => store.components.Link);
  const userCanCreateContest = useUserStore(state => state.user.permissions.contests.create);
  const t = useI18nStore(state => state.i18n.t);
  const userPreferredLanguage = useUserStore(state => state.user.settings?.[ProfileSetting.LANGUAGE]);
  
  const event: Omit<SubscribeContestChangesWebSocketEventDto, 'clientId'> = {
    event: WebSocketSubscriptionEvent.SUBSCRIBE_CONTEST_CHANGES,
    contestKey: contestKey,
  };
  useSubscribe(
    event,
    (data) => {
      if (isContestChangesWebSocketResponseEventDto(data)) {
        reloadContestLive();
      }
    },
  );
  
  useEffect(() => {
    const { url, ...options } = jukiApiManager.API_V2.export.contest.problems.statementsToPdf({
      params: {
        key: contest.key,
        language: userPreferredLanguage,
      },
    });
    void authorizedRequest(url, options);
  }, [ contest.key, userPreferredLanguage ]);
  
  const { user: { isAdministrator, isManager } } = contest;
  
  // the tabs not opened yet preload their data when the browser is idle (see TabsInlineBody), so they open instantly;
  // the other tabs use the data useContestData already loads
  const preload = usePreload();
  
  // the tabs (and their bodies) only change with the contest data or the selected problem
  const tabHeaders = useMemo(() => {
    const tabHeaders: TabsType<ContestTab> = {
      [ContestTab.OVERVIEW]: {
        key: ContestTab.OVERVIEW,
        header: <T className="tt-ce ws-np">overview</T>,
        body: <ViewOverview contest={contest} reloadContest={reloadContest} />,
      },
    };
  
    // a staff member without another role only gets the contest page and its queue from the API: the other tabs would
    // be empty (their data answers 404 to it)
    if (isOnlyContestStaff(contest)) {
      if (canViewStaffTab(contest)) {
        tabHeaders[ContestTab.STAFF] = {
          key: ContestTab.STAFF,
          header: <T className="tt-ce ws-np">staff</T>,
          body: <ViewStaff key="staff" contest={contest} />,
        };
      }
      return tabHeaders;
    }
  
    const problems = Object.values(contest.problems);
    problems.sort((problemA, problemB) => problemA.index.localeCompare(problemB.index));
    const problemArrayIndex = problems.findIndex(problem => problem.index === problemIndex);
    const problem = problems[problemArrayIndex];
  
    const canViewContest = isAdministrator || isManager || contest.isLive || contest.isPast || contest.isEndless;
  
    if (canViewContest) {
      if (problemArrayIndex !== -1) {
        tabHeaders[ContestTab.PROBLEMS] = {
          key: ContestTab.PROBLEMS,
          // every problem as a letter coloured by the user's status (accepted / tried), instead of only ‹ A ›
          header: (
            <div className="jk-row gap nowrap left">
              <Link href={jukiAppRoutes.JUDGE().contests.view({ key: contest.key, tab: ContestTab.PROBLEMS })}>
                <T className="tt-ce ws-np clickable jk-br-ie" style={{ padding: '2px 4px' }}>problems</T>
              </Link>
              <div className="jk-row gap nowrap contest-problem-letters">
                {problems.map(({ index, myAttempts, mySuccess }) => (
                  <Link
                    key={index}
                    href={jukiAppRoutes.JUDGE().contests.view({ key: contest.key, tab: ContestTab.PROBLEMS, subTab: index })}
                    className={classNames('contest-problem-letter jk-br-ie fw-bd', {
                      selected: index === problemIndex,
                      accepted: !!myAttempts && !!mySuccess,
                      wrong: !!myAttempts && !mySuccess,
                    })}
                  >
                    {index}
                  </Link>
                ))}
              </div>
            </div>
          ),
          body: (
            <ViewProblemContest problem={problem} contest={contest} reloadContest={reloadContest} />
          ),
        };
      } else {
        tabHeaders[ContestTab.PROBLEMS] = {
          key: ContestTab.PROBLEMS,
          header: (
            <div className="jk-row gap nowrap left">
              <T className="tt-ce ws-np">problems</T>
            </div>
          ),
          body: <ViewProblems key="problems-view" contest={contest} reloadContest={reloadContest} />,
        };
      }
      tabHeaders[ContestTab.SCOREBOARD] = {
        key: ContestTab.SCOREBOARD,
        preload: () => {
          const unfrozen = !contest.settings.scoreboardLocked;
          void preload(jukiApiManager.API_V2.contest.getScoreboardList({ params: { key: contest.key, unfrozen, official: true } }).url);
          void preload(jukiApiManager.API_V2.contest.getScoreboardList({ params: { key: contest.key, unfrozen, official: false } }).url);
        },
        header: <T className="tt-ce ws-np">scoreboard</T>,
        body: (
          <ViewScoreboard
            key="scoreboard"
            contest={contest}
            reloadContest={reloadContest}
          />
        ),
      };
    }
  
    tabHeaders[ContestTab.SUBMISSIONS] = {
      key: ContestTab.SUBMISSIONS,
      // first page with the default sort and filters (the URL ViewSubmissions requests when nothing was changed)
      preload: () => {
        void preload(jukiApiManager.API_V2.submission.getSummaryList({
          params: { page: 1, pageSize: 25, filterUrl: toFilterUrl({ contestKeys: contest.key }), sortUrl: '' },
        }).url);
      },
      header: <T className="tt-ce ws-np">submissions</T>,
      body: <ViewSubmissions key="submissions" contest={contest} />,
    };
  
    if (contest.settings.clarifications && !contest.isGlobal) {
      tabHeaders[ContestTab.CLARIFICATIONS] = {
        key: ContestTab.CLARIFICATIONS,
        header: <T className="tt-ce ws-np">clarifications</T>,
        body: <ViewClarifications key="clarifications" contest={contest} />,
      };
    }
    tabHeaders[ContestTab.MEMBERS] = {
      key: ContestTab.MEMBERS,
      header: <T className="tt-ce">members</T>,
      body: (
        <div className="jk-col gap stretch">
          <EditViewMembers key="members" contest={contest} />
          {/* the seats of the participants, for the balloon runners */}
          {(isAdministrator || isManager) && getStaffSettings(contest).staffEnabled && (
            <ContestParticipantsLocations key="locations" contest={contest} reloadContest={reloadContest} />
          )}
        </div>
      ),
    };
    if ((isAdministrator || isManager || contest.isPast || contest.isEndless || contest.isGlobal)) {
      tabHeaders[ContestTab.EVENTS] = {
        key: ContestTab.EVENTS,
        header: <T className="tt-ce">events</T>,
        body: (
          <ViewEvents key="events" contest={contest} />
        ),
      };
    }
    // the last tab: while the contest is future or live only its judges (owner, administrators, managers) see it; once
    // past (or global, endless) everyone (the API counts only the submissions before the freeze while the scoreboard is
    // locked). The tab key is not in the ContestTab enum of base-ui yet.
    if (isAdministrator || isManager || contest.isPast || contest.isGlobal || contest.isEndless) {
      tabHeaders[CONTEST_STATISTICS_TAB] = {
        key: CONTEST_STATISTICS_TAB,
        header: <T className="tt-ce ws-np">statistics</T>,
        body: <ViewStatistics key="statistics" contest={contest} />,
      };
    }
    // the staff task queue (balloons, print requests): its admins, managers and staff members, when it is enabled. It
    // shows only the tasks, never the scoreboard, so the staff phones do not leak the results during the freeze
    if (canViewStaffTab(contest)) {
      tabHeaders[ContestTab.STAFF] = {
        key: ContestTab.STAFF,
        header: <T className="tt-ce ws-np">staff</T>,
        body: <ViewStaff key="staff" contest={contest} />,
      };
    }
    return tabHeaders;
  }, [ contest, problemIndex, reloadContest, Link, isAdministrator, isManager, preload ]);
  
  const extraNodes: ReactNode[] = [];
  
  if (isHugeScreen) {
    extraNodes.push(<ContestTimeTimer key="contest-timer" contest={contest} reloadContest={reloadContest} />);
  }
  
  if (userCanCreateContest && (contest.isPast || contest.user.isAdministrator || contest.user.isManager)) {
    extraNodes.push(
      <TabsInlineButtonLoader
        key="contest-copy"
        onClick={async setLoaderStatus => {
          setLoaderStatus(Status.LOADING);
          const { name, ...parsedContest } = toUpsertContestDtoUI(contest);
          localStorage.setItem(LS_INITIAL_CONTEST_KEY, JSON.stringify({
            ...parsedContest,
            key: `${contest.key}-${t('copy')}`,
            name: `${name} (${t('COPY')})`,
          }));
          pushRoute(jukiAppRoutes.JUDGE().contests.new());
          setLoaderStatus(Status.SUCCESS);
        }}
        icon={<FileCopyIcon />}
        type="secondary"
        label="copy"
      />,
    );
  }
  
  extraNodes.push(
    <DocumentMembersButton
      key="contest-members"
      isAdministrator={contest.user.isAdministrator}
      members={contest.members}
      documentOwner={contest.owner}
      documentName={<T>contest</T>}
      saveApi={(body) => jukiApiManager.API_V2.contest.updateMembers({ params: { key: contest.key }, body })}
      reloadDocument={reloadContest}
      copyLink={() => jukiAppRoutes.JUDGE(typeof window !== 'undefined' ? window.location.origin : '').contests.view({ key: contest.key })}
      {...contestAccessProps(false)}
    >
      <TabsInlineButton icon={<ShareIcon />} label="share" />
    </DocumentMembersButton>,
  );
  
  if (isAdministrator) {
    extraNodes.push(
      <Link key="contest-edit" href={jukiAppRoutes.JUDGE().contests.edit({ key: contest.key })}>
        <TabsInlineButton icon={<EditIcon />} label="edit" />
      </Link>,
    );
  }
  
  const breadcrumbs: ReactNode[] = [
    <Link
      href={jukiAppRoutes.JUDGE().contests.list({ tab: ContestsTab.CLASSICS })}
      className="link"
      key="contests"
    >
      <T className="tt-se">contests</T>
    </Link>,
    <div className="jk-row gap left cr-th" key="contest-name">
      <div>
        {contest.name}
      </div>
      {(isMediumScreen || isLargeScreen) && (
        <ContestTimeTimer contest={contest} reloadContest={reloadContest} />
      )}
    </div>,
  ];
  
  return (
    <TwoContentLayout
      breadcrumbs={breadcrumbs}
      tabs={tabHeaders}
      tabButtons={extraNodes}
      selectedTabKey={contestTab}
      getHrefOnTabChange={tab => jukiAppRoutes.JUDGE().contests.view({ key: contestKey, tab, subTab: problemIndex })}
      tabsInlineClassName={isSmallScreen ? 'tx-s' : ''}
    >
      {(isLoadingAny || isValidatingAny) && (
        <LineLoader style={{ '--line-loader-color': 'var(--cr-io-lt)' } as CSSProperties} delay={1} />
      )}
      {!isSuccess && (
        <LineLoader style={{ '--line-loader-color': 'var(--cr-er)' } as CSSProperties} delay={1} />
      )}
      {isSmallScreen && (
        <>
          <div className="jk-row nowrap gap extend left">
            <h2
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              className="line-height-1"
            >
              {contest.name}
            </h2>
          </div>
          <ContestTimeTimer contest={contest} reloadContest={reloadContest} />
        </>
      )}
      {!contest.isEndless && !contest.isGlobal && (
        <div
          style={{
            width: 'calc(100% - var(--pad-md) - var(--pad-md))',
            bottom: -8,
            left: 'var(--pad-md)',
            position: 'absolute',
          }}
          className="display-on-hover-8"
        >
          <ContestTimeProgress contest={contest} reloadContest={reloadContest} exact />
        </div>
      )}
    </TwoContentLayout>
  );
}

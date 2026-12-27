'use client';

import { T } from 'components';
import { jukiAppRoutes } from 'config';
import { PROBLEM_VERDICT } from 'config/constants';
import {
  getContestClarificationsUrlMatcher,
  getUserKey,
  isUserNotificationContestClarificationWebSocketResponseEventDto,
  isUserNotificationSubmissionWebSocketResponseEventDto,
} from 'helpers';
import { useJukiNotification, useMatchMutate, useSubscribe, useUIStore, useUserStore } from 'hooks';
import {
  ContestClarificationNotificationType,
  ContestTab,
  ProblemVerdict,
  SubscribeUserNotificationWebsocketEventDto,
  WebSocketSubscriptionEvent,
} from 'types';

const MAX_CLARIFICATION_TEXT_LENGTH = 160;

export function UserNotificationProvider({}) {
  const userNickname = useUserStore(store => store.user.nickname);
  const userOrganizationKey = useUserStore(store => store.user.organization.key);
  const { addSuccessNotification, addErrorNotification, addInfoNotification } = useJukiNotification();
  const mutate = useMatchMutate();
  const Link = useUIStore(store => store.components.Link);
  const event: Omit<SubscribeUserNotificationWebsocketEventDto, 'clientId'> = {
    event: WebSocketSubscriptionEvent.SUBSCRIBE_USER_NOTIFICATION,
    userKey: getUserKey(userNickname, userOrganizationKey),
  };
  
  useSubscribe(
    event,
    (data) => {
      // a question (to the judges) or an answer / clarification of a judge (to the contestants) of a contest
      if (isUserNotificationContestClarificationWebSocketResponseEventDto(data)) {
        const { contestKey, contestName, type, problemIndex, problemJudgeKey, text, public: isPublic } = data.content;
        void mutate(getContestClarificationsUrlMatcher(contestKey));
        const title = type === ContestClarificationNotificationType.QUESTION
          ? 'new question'
          : isPublic ? 'new clarification' : 'new clarification for you';
        const shortText = text.length > MAX_CLARIFICATION_TEXT_LENGTH
          ? `${text.slice(0, MAX_CLARIFICATION_TEXT_LENGTH)}…`
          : text;
        addInfoNotification(
          <div className="jk-col left stretch gap">
            <T className="tt-se fw-bd">{title}</T>
            <div className="tx-t jk-row left"><T className="tt-se">contest</T>: {contestName}</div>
            <div className="tx-t jk-row left">
              {problemJudgeKey
                ? <><T className="tt-se">problem</T>: {problemIndex || problemJudgeKey}</>
                : <T className="tt-se">general</T>}
            </div>
            {!!shortText && <div className="tx-s" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{shortText}</div>}
            <Link
              href={jukiAppRoutes.JUDGE().contests.view({ key: contestKey, tab: ContestTab.CLARIFICATIONS })}
              className="link tx-s"
            >
              <T className="tt-se">see clarifications</T>
            </Link>
          </div>,
        );
        return;
      }
      if (isUserNotificationSubmissionWebSocketResponseEventDto(data)) {
        const contest = data.content.contest;
        const verdict = data.content.verdict;
        const problem = data.content.problem;
        
        const points = data?.content.points || 0;
        const header = contest ?
          <>
            <div className="tx-s jk-row"><T className="tt-se">problem</T>: ({contest.problemIndex}) {problem.name}</div>
            <div className="tx-t jk-row"><T className="tt-se">contest</T>: {contest.name}</div>
          </>
          : <div className="tx-s jk-row"><T className="tt-se">problem</T>: {problem.name}</div>;
        const verdictLabel = (
          <div className="jk-row gap">
            <span>({verdict})</span>
            <T className="tt-ce">{PROBLEM_VERDICT[verdict]?.label}</T>
          </div>
        );
        if (verdict === ProblemVerdict.AC) {
          addSuccessNotification(
            <div className="jk-col">
              {verdictLabel}
              {header}
            </div>,
            !contest?.isUpsolving && (contest?.isFrozen || contest?.isQuiet),
          );
        } else if (verdict === ProblemVerdict.PA) {
          addSuccessNotification(
            <div className="jk-col">
              <div>
                <T className="tt-ce">{PROBLEM_VERDICT[ProblemVerdict.PA].label}</T>
                &nbsp;
                ({points} <T>pts.</T>)
              </div>
              {header}
            </div>,
            !contest?.isUpsolving && (contest?.isFrozen || contest?.isQuiet),
          );
        } else if (Object.keys(PROBLEM_VERDICT).includes(verdict)) {
          addErrorNotification(
            <div className="jk-col">
              {verdictLabel}
              {header}
            </div>,
            !contest?.isUpsolving && (contest?.isFrozen || contest?.isQuiet),
          );
        } else {
          addErrorNotification(
            <div className="jk-col">
              {verdict}
              {header}
            </div>,
            !contest?.isUpsolving && (contest?.isFrozen || contest?.isQuiet),
          );
        }
      }
    },
  );
  
  return null;
}

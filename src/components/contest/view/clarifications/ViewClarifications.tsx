'use client';

import {
  Button,
  ButtonLoader,
  CommentIcon,
  EditIcon,
  Input,
  InputSelect,
  InputToggle,
  MdMathEditor,
  MdMathViewer,
  Modal,
  NotificationsActiveIcon,
  ScheduleIcon,
  T,
  UserNicknameLink,
} from 'components';
import { jukiApiManager } from 'config';
import { authorizedRequest, classNames, cleanRequest, getContestClarificationsUrlMatcher, getUserKey } from 'helpers';
import { useDateFormat, useJukiNotification, useMatchMutate, useMemo, useState, useUIStore } from 'hooks';
import { ContentResponseType, ContestClarificationResponseDto, Status } from 'types';
import { ContestDataUI } from '../types';

type ClarificationForm = {
  clarificationId: string,
  problemJudgeKey: string,
  question: string,
  answer: string,
  public: boolean,
  // a clarification sent by a judge (not a question of a contestant): when it is private it goes to one participant
  sentByJudge: boolean,
  recipientUserKey: string,
};

// sent by a judge (not a question of a contestant): asked and answered at the same time by the same user
const isSentByJudge = (clarification: ContestClarificationResponseDto) => !!clarification.recipientUser || (
  clarification.askedAt === clarification.answeredAt
  && clarification.questionUser.nickname === clarification.answerUser.nickname
  && clarification.questionUser.organization.key === clarification.answerUser.organization.key
);

const ClarificationModal = ({ contest, clarification, setClarification }: {
  contest: ContestDataUI,
  clarification: ClarificationForm,
  setClarification: (clarification: ClarificationForm | null) => void,
}) => {
  const { isAdministrator, isParticipant, isManager } = contest.user;
  const isJudgeOrAdmin = isManager || isAdministrator;
  const { notifyResponse } = useJukiNotification();
  const matchMutate = useMatchMutate();
  // the participants of the contest (in an open one, the registered ones) and the contestants who asked
  const recipientOptions = useMemo(() => {
    const users: { [userKey: string]: string } = {};
    for (const [ userKey, member ] of Object.entries(contest.members.participants || {})) {
      users[userKey] = member.nickname;
    }
    for (const item of contest.clarifications || []) {
      const user = isSentByJudge(item) ? item.recipientUser : item.questionUser;
      if (user?.nickname) {
        users[getUserKey(user.nickname, user.organization.key)] ??= user.nickname;
      }
    }
    return Object.entries(users)
      .sort(([ , nicknameA ], [ , nicknameB ]) => nicknameA.localeCompare(nicknameB))
      .map(([ userKey, nickname ]) => ({ value: userKey, label: <span>{nickname}</span> }));
  }, [ contest.members.participants, contest.clarifications ]);

  return (
    <Modal isOpen onClose={() => setClarification(null)} closeIcon>
      <div className="jk-pg-md jk-col gap stretch">
        <h3><T className="tt-se">clarification</T></h3>
        <div className="jk-form-item">
          <InputSelect
            label={<T className="tt-se">problem</T>}
            labelPlacement="top"
            options={[
              { value: '', label: <T className="tt-se">general</T> },
              ...(Object.values(contest.problems)
                .map(problem => ({
                  value: problem.key,
                  label: <>
                    <span
                      className="fw-bd"
                    >{problem.index}</span>
                    - {problem.name} ({problem.judge.key} {problem.key})
                  </>,
                }))),
            ]}
            selectedOption={{
              value: clarification.problemJudgeKey,
              label: clarification.problemJudgeKey === '' || Object.values(contest.problems).map(problem => problem.key).includes(clarification.problemJudgeKey)
                ? undefined
                : <T className="tt-se">problem not found</T>,
            }}
            onChange={({ value }) => setClarification({ ...clarification, problemJudgeKey: value })}
            expand
          />
        </div>
        <div className="jk-form-item">
          <Input
            label={<T className="tt-se">question</T>}
            labelPlacement="top"
            onChange={question => setClarification({ ...clarification, question })}
            value={clarification.question}
          />
        </div>
        {isJudgeOrAdmin && (
          <div className="jk-form-item">
            <label>
              <div className="jk-row left gap"><T className="fw-bd tt-se">answer</T></div>
            </label>
            <MdMathEditor
              onChange={answer => setClarification({ ...clarification, answer })}
              value={clarification.answer || '\n\n'}
              informationButton
              enableTextPlain
              enableImageUpload
              enableIA
            />
          </div>
        )}
        {isJudgeOrAdmin && (
          <div>
            <T className="tt-se fw-bd">visible for</T>
            <InputToggle
              checked={clarification.public}
              onChange={(value) => setClarification({ ...clarification, public: value })}
              leftLabel={
                <T className={classNames('tt-se', { 'fw-bd': !clarification.public })}>
                  {clarification.sentByJudge ? 'one contestant' : 'contestant who asked'}
                </T>
              }
              rightLabel={
                <T className={classNames('tt-se', { 'fw-bd': clarification.public })}>all contestants</T>
              }
            />
          </div>
        )}
        {isJudgeOrAdmin && clarification.sentByJudge && !clarification.public && (
          <div className="jk-form-item">
            <InputSelect
              label={<T className="tt-se">contestant</T>}
              labelPlacement="top"
              options={[
                { value: '', label: <T className="tt-se">select a contestant</T> },
                ...recipientOptions,
              ]}
              selectedOption={{ value: clarification.recipientUserKey }}
              onChange={({ value }) => setClarification({ ...clarification, recipientUserKey: value })}
              expand
            />
          </div>
        )}
        <div className="jk-row right gap">
          <Button type="secondary" onClick={() => setClarification(null)}><T>cancel</T></Button>
          <ButtonLoader
            onClick={async (setLoaderStatus) => {
              setLoaderStatus(Status.LOADING);
              let payload = {} as Parameters<typeof jukiApiManager.API_V2.contest.createClarification>[0]['body'];
              if (isJudgeOrAdmin) {
                payload = {
                  problemJudgeKey: clarification.problemJudgeKey,
                  question: clarification.question,
                  answer: clarification.answer,
                  public: clarification.public,
                  ...(clarification.sentByJudge && !clarification.public
                    ? { recipientUserKey: clarification.recipientUserKey }
                    : {}),
                };
              } else if (isParticipant) {
                payload = {
                  problemJudgeKey: clarification.problemJudgeKey,
                  question: clarification.question,
                };
              }
              const { url, ...options } = clarification.clarificationId
                ? jukiApiManager.API_V2.contest.answerClarification({
                  params: { key: contest.key + '', clarificationId: clarification.clarificationId },
                  // as before: the API validates it (only a judge answers)
                  body: payload as Parameters<typeof jukiApiManager.API_V2.contest.answerClarification>[0]['body'],
                })
                : jukiApiManager.API_V2.contest.createClarification({ params: { key: contest.key as string }, body: payload });
              const response = cleanRequest<ContentResponseType<string>>(await authorizedRequest(url, options));
              if (notifyResponse(response, setLoaderStatus)) {
                setLoaderStatus(Status.LOADING);
                await matchMutate(getContestClarificationsUrlMatcher(contest.key));
                setLoaderStatus(Status.SUCCESS);
                setClarification(null);
              }
            }}
          >
            <T>send</T>
          </ButtonLoader>
        </div>
      </div>
    </Modal>
  );
};

export const ViewClarifications = ({ contest }: { contest: ContestDataUI }) => {
  
  const { dtf } = useDateFormat();
  const { isAdministrator, isParticipant, isManager } = contest.user;
  const [ clarification, setClarification ] = useState<null | ClarificationForm>(null);
  const { Image } = useUIStore(store => store.components);
  const isJudgeOrAdmin = isManager || isAdministrator;
  
  return (
    <div className="jk-col top jk-pg-md nowrap">
      <div className="jk-row">
        {(isJudgeOrAdmin || isParticipant) && (
          isJudgeOrAdmin ? (
            <Button
              icon={<NotificationsActiveIcon />}
              onClick={() => setClarification({
                clarificationId: '',
                problemJudgeKey: '',
                question: '',
                answer: '',
                public: true,
                sentByJudge: true,
                recipientUserKey: '',
              })}
            >
              <T className="tt-se fw-bd">send clarification</T>
            </Button>
          ) : isParticipant && (
            <Button
              icon={<NotificationsActiveIcon />}
              onClick={() => setClarification({
                clarificationId: '',
                problemJudgeKey: '',
                question: '',
                answer: '',
                public: false,
                sentByJudge: false,
                recipientUserKey: '',
              })}
            >
              <T className="tt-se fw-bd">ask question</T>
            </Button>
          )
        )}
      </div>
      <div className="jk-pg-md jk-col stretch gap">
        {[ ...(contest?.clarifications ?? []) ]
          .sort((c1, c2) => {
            if (c2?.answeredAt === c1?.answeredAt) {
              return 0;
            }
            if (!c1?.answeredAt) {
              return -1;
            }
            if (!c2?.answeredAt) {
              return 1;
            }
            return c2?.answeredAt - c1?.answeredAt;
          })
          // a general clarification has no problem (problemJudgeKey === '')
          ?.filter(clarification => isJudgeOrAdmin || !clarification.problemJudgeKey || !!contest?.problems?.[clarification.problemJudgeKey]?.index)
          ?.map(clarification => {
            return (
              <div className="jk-pg-md jk-br-ie pn-re bc-we jk-col gap stretch" key={clarification.key}>
                {isJudgeOrAdmin && (
                  <div style={{ position: 'absolute', top: 0, right: 0 }}>
                    <Button
                      style={{ borderTopLeftRadius: 0, borderBottomRightRadius: 0 }}
                      onClick={() => {
                        setClarification({
                          clarificationId: clarification.key,
                          problemJudgeKey: clarification.problemJudgeKey,
                          question: clarification.question,
                          answer: clarification.answer,
                          public: clarification.public,
                          // sent by a judge: asked and answered at the same time by the same user
                          sentByJudge: isSentByJudge(clarification),
                          recipientUserKey: clarification.recipientUser
                            ? getUserKey(clarification.recipientUser.nickname, clarification.recipientUser.organization.key)
                            : '',
                        });
                      }}
                      icon={!!clarification.answeredAt ? <EditIcon /> : <CommentIcon />}
                    >
                      {!!clarification.answeredAt
                        ? <T className="tt-se">edit</T>
                        : <T className="tt-se">answer</T>}
                    </Button>
                  </div>
                )}
                <div className="tx-h fw-bd cr-py bc-hl jk-pg-xsm jk-br-ie">{clarification.question}</div>
                <div className="jk-row left gap tx-s">
                  <div className="jk-row gap">
                    <div
                      data-tooltip-id="jk-tooltip"
                      data-tooltip-content={dtf(clarification.askedAt)}
                      data-tooltip-t-class-name="ws-np"
                      className="jk-row"
                    >
                      <ScheduleIcon className="cr-py" size="small" />
                    </div>
                    <UserNicknameLink
                      nickname={clarification.questionUser.nickname}
                      organizationKey={clarification.questionUser.organization.key}
                    >
                      <div
                        className="jk-row"
                        data-tooltip-id="jk-tooltip"
                        data-tooltip-content={clarification.questionUser.nickname}
                      >
                        <Image
                          src={clarification.questionUser.imageUrl}
                          alt={clarification.questionUser.nickname}
                          className="jk-user-profile-img small elevation-1"
                          width={24}
                          height={24}
                        />
                      </div>
                    </UserNicknameLink>
                  </div>
                  <div className="jk-row nowrap gap">
                    <div className="jk-tag primary-light">
                      {!clarification.problemJudgeKey
                        ? <T className="tt-se">general</T>
                        : <div>
                          <T className="tt-se">problem</T>&nbsp;
                          <span className="fw-bd">
                            {contest?.problems?.[clarification.problemJudgeKey]?.index
                              || <><T>problem deleted</T> ({clarification.problemJudgeKey})</>}
                          </span>
                        </div>}
                    </div>
                    <div className="jk-tag bc-hl">
                      {clarification.public
                        ? <T className="tt-se">public</T>
                        : isJudgeOrAdmin
                          ? clarification.recipientUser
                            ? <><T className="tt-se">only for</T>&nbsp;<span className="fw-bd">{clarification.recipientUser.nickname}</span></>
                            : <T className="tt-se">only for the user</T>
                          : <T className="tt-se">only for you</T>
                      }
                    </div>
                    {!clarification.answeredAt && (
                      <div className="jk-tag bc-er cr-we"><T className="tt-se">not answered yet</T></div>
                    )}
                  </div>
                </div>
                {!!clarification.answeredAt && (
                  <div className="jk-row gap left top stretch nowrap">
                    <div
                      data-tooltip-id="jk-tooltip"
                      data-tooltip-content={dtf(clarification.answeredAt)}
                      data-tooltip-t-class-name="ws-np"
                      className="jk-row"
                    >
                      <ScheduleIcon size="small" />
                    </div>
                    <div className="flex-1" style={{ overflow: 'auto', maxWidth: 'calc(100vw - 300px)' }}>
                      <MdMathViewer source={clarification.answer} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
      </div>
      {clarification && (
        <ClarificationModal
          contest={contest}
          clarification={clarification}
          setClarification={setClarification}
        />
      )}
    </div>
  );
};

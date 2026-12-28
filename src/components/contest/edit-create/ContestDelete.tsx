'use client';

import { ButtonLoader, T } from 'components';
import { jukiApiManager, jukiAppRoutes } from 'config';
import { authorizedRequest, cleanRequest } from 'helpers';
import { useJukiNotification, useRouterStore } from 'hooks';
import { ContentResponseType, ContestsTab, Status, UserOrganizationBasicInfoResponseDto } from 'types';

interface ProblemStatementProps {
  documentOwner: UserOrganizationBasicInfoResponseDto,
  contestKey: string,
  deleted: boolean,
}

export const ContestDelete = ({ contestKey, deleted }: ProblemStatementProps) => {
  
  const { notifyResponse } = useJukiNotification();
  const pushRoute = useRouterStore(state => state.pushRoute);
  
  if (deleted) {
    return (
      <div className="jk-col gap jk-pg bc-we jk-br-ie cr-er">
        <T className="tt-se cr-er fw-bd">already deleted</T>
      </div>
    );
  }
  
  return (
    <div className="jk-col gap jk-pg bc-we jk-br-ie cr-er">
      <T className="tt-se cr-er fw-bd">Are you sure you want to delete it?</T>
      <div style={{ display: 'ruby' }}>
        <T className="tt-se cr-er">you will no longer have access to this contest</T>, &nbsp;
        <T className="cr-er">to see it again contact the administrator</T>.
      </div>
      <ButtonLoader
        onClick={async (setLoaderStatus) => {
          setLoaderStatus(Status.LOADING);
          setLoaderStatus(Status.LOADING);
          const { url, ...options } = jukiApiManager.API_V2.contest.delete({ params: { key: contestKey } });
          const response = cleanRequest<ContentResponseType<true>>(await authorizedRequest(url, options));
          if (notifyResponse(response, setLoaderStatus)) {
            pushRoute({ pathname: jukiAppRoutes.JUDGE().contests.list({ tab: ContestsTab.CLASSICS }) });
          }
        }}
        className="bc-er"
      >
        <T>delete</T>
      </ButtonLoader>
    </div>
  );
};

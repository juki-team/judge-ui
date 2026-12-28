'use client';

import {
  EditCreateContest,
  EntityUpdateLayout,
  FetcherLayer,
  LinkLastPath,
  PageNotFound,
  T,
  TwoContentLayout,
} from 'components';
import { jukiApiManager, jukiAppRoutes } from 'config';
import { EMPTY_ENTITY_MEMBERS } from 'config/constants';
import { oneTab, toUpsertContestDto, toUpsertContestDtoUI } from 'helpers';
import { useFetcher, useMemo, useUserStore } from 'hooks';
import {
  ContentResponseType,
  ContestClarificationsResponseDto,
  ContestDataResponseDto,
  ContestEventsResponseDto,
  ContestMembersResponseDto,
  LastPathKey,
} from 'types';
import { ContestDataUI } from '../../../../../../components/contest/view/types';

export function ContestEditPage({ contestKey }: { contestKey: string }) {
  
  const breadcrumbs = [
    <LinkLastPath lastPathKey={LastPathKey.CONTESTS} key="contests"><T className="tt-se">contests</T></LinkLastPath>,
  ];
  
  const Error = (
    <TwoContentLayout breadcrumbs={breadcrumbs} tabs={oneTab(<PageNotFound />)}>
      <h2><T className="tt-se">contest not found</T></h2>
    </TwoContentLayout>
  );
  
  return (
    <FetcherLayer<ContentResponseType<ContestDataResponseDto>>
      url={jukiApiManager.API_V2.contest.getData({ params: { key: contestKey as string } }).url}
      errorView={Error}
    >
      {({ data }) => {
        if (data.content.user.isAdministrator || data.content.user.isManager) {
          return <ContestDataEdit contest={data.content} />;
        }
        return Error;
      }}
    </FetcherLayer>
  );
}

const ContestDataEdit = ({ contest }: { contest: ContestDataResponseDto }) => {
  const organizationKey = useUserStore(state => state.organization.key);
  const { data: dataEvents, isLoading: isLoadingEvents } = useFetcher<ContentResponseType<ContestEventsResponseDto>>(
    jukiApiManager.API_V2.contest.getDataEvents({ params: { key: contest.key, organizationKey } }).url,
  );
  const { data: dataMembers, isLoading: isLoadingMembers } = useFetcher<ContentResponseType<ContestMembersResponseDto>>(
    jukiApiManager.API_V2.contest.getDataMembers({ params: { key: contest.key, organizationKey } }).url,
  );
  const {
    data: dataClarifications,
    isLoading: isLoadingClarifications,
  } = useFetcher<ContentResponseType<ContestClarificationsResponseDto>>(
    jukiApiManager.API_V2.contest.getDataClarifications({ params: { key: contest.key, organizationKey } }).url,
  );
  
  const contestData: ContestDataUI = useMemo(() => {
    return {
      ...contest,
      events: dataEvents?.success ? dataEvents.content.events : [],
      members: dataMembers?.success ? dataMembers.content.members : {
        ...EMPTY_ENTITY_MEMBERS(),
        administrators: {},
        managers: {},
        guests: {},
        spectators: {},
        participants: {},
      },
      // the staff (runners) of the contest, edited with the members
      ...(dataMembers?.success && dataMembers.content.staff ? { staff: dataMembers.content.staff } : {}),
      clarifications: dataClarifications?.success ? dataClarifications.content.clarifications : [],
    };
  }, [ contest, dataEvents, dataMembers, dataClarifications ]);
  
  if (isLoadingEvents || isLoadingMembers || isLoadingClarifications) {
    return null;
  }
  
  return (
    <EntityUpdateLayout
      entity={toUpsertContestDtoUI(contestData)}
      entityKey={contest.key}
      Cmp={EditCreateContest}
      viewRoute={(entityKey) => jukiAppRoutes.JUDGE().contests.view({ key: entityKey })}
      updateApi={(key, body) => jukiApiManager.API_V2.contest.update({ params: { key }, body })}
      viewApiURL={entityKey => jukiApiManager.API_V2.contest.getData({ params: { key: entityKey } }).url}
      toEntityUpsert={toUpsertContestDto}
    />
  );
};

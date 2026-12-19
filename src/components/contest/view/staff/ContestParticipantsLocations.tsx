'use client';

import { ButtonLoader, Input, T, TextArea, WarningIcon } from 'components';
import { JUDGE_API_V1 } from 'config/constants';
import { authorizedRequest, cleanRequest } from 'helpers';
import { useEffect, useJukiNotification, useMemo, useState } from 'hooks';
import {
  ContentResponseType,
  type ContestParticipantsLocationsResponseDto,
  HTTPMethod,
  Status,
  type UpsertContestParticipantsLocationsDto,
} from 'types';
import type { ContestDataUI } from '../types';

type ContestParticipantsLocationsProps = {
  contest: ContestDataUI,
  reloadContest?: () => unknown,
};

// "nickname,location" by line (the location can have commas: everything after the first one); a header line is skipped
export const parseLocationsCsv = (csv: string): UpsertContestParticipantsLocationsDto['locations'] => {
  const locations: UpsertContestParticipantsLocationsDto['locations'] = [];
  for (const line of csv.split(/\r?\n/)) {
    const separator = line.indexOf(',');
    if (separator === -1) {
      continue;
    }
    const nickname = line.slice(0, separator).trim();
    const location = line.slice(separator + 1).trim().replace(/^"(.*)"$/, '$1');
    if (!nickname || nickname.toLowerCase() === 'nickname') {
      continue;
    }
    locations.push({ nickname, location });
  }
  return locations;
};

/**
 * The seats of the participants of the contest (per contest: the same user sits in different places in different
 * contests), for the balloon runners: one by one or imported from a CSV `nickname,location`. Re-importing overwrites,
 * the nicknames that are not participants are listed.
 */
export const ContestParticipantsLocations = ({ contest, reloadContest }: ContestParticipantsLocationsProps) => {

  const { notifyResponse } = useJukiNotification();
  const participants = useMemo(() => Object.entries(contest.members.participants || {})
    .map(([ userKey, member ]) => ({ userKey, nickname: member.nickname }))
    .sort((a, b) => a.nickname.localeCompare(b.nickname)), [ contest.members.participants ]);
  const savedLocations = useMemo(() => {
    const locations: Record<string, string> = {};
    for (const { userKey } of participants) {
      locations[userKey] = contest.participantsData?.[userKey]?.location ?? '';
    }
    return locations;
  }, [ participants, contest.participantsData ]);

  const [ locations, setLocations ] = useState(savedLocations);
  useEffect(() => setLocations(savedLocations), [ savedLocations ]);
  const [ csv, setCsv ] = useState('');
  const [ unknownNicknames, setUnknownNicknames ] = useState<string[]>([]);

  const changed = participants.filter(({ userKey }) => (locations[userKey] ?? '') !== (savedLocations[userKey] ?? ''));

  const save = async (setLoaderStatus: (status: Status) => void, body: UpsertContestParticipantsLocationsDto) => {
    setLoaderStatus(Status.LOADING);
    const response = cleanRequest<ContentResponseType<ContestParticipantsLocationsResponseDto>>(await authorizedRequest(
      JUDGE_API_V1.CONTEST.PARTICIPANTS_LOCATIONS(contest.key),
      { method: HTTPMethod.PUT, body: JSON.stringify(body) },
    ));
    if (notifyResponse(response, setLoaderStatus) && response.success) {
      setUnknownNicknames(response.content.unknownNicknames);
      await reloadContest?.();
      return true;
    }
    return false;
  };

  return (
    <div className="jk-col gap stretch bc-we jk-br-ie jk-pg-sm">
      <div className="jk-row gap left">
        <T className="tt-se fw-bd tx-l">locations</T>
        <T className="tt-se tx-s cr-g3">the seat of each participant, shown first on the balloon tasks</T>
      </div>
      {!!unknownNicknames.length && (
        <div className="jk-row gap left">
          <WarningIcon className="cr-wg" />
          <T className="tt-se">these nicknames are not participants of the contest</T>:
          <span className="fw-bd">{unknownNicknames.join(', ')}</span>
        </div>
      )}
      <div className="jk-col gap stretch">
        {participants.map(({ userKey, nickname }) => (
          <div key={userKey} className="jk-row gap nowrap left">
            <span className="fw-bd" style={{ width: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{nickname}</span>
            <Input
              expand
              placeholder="Table 12"
              value={locations[userKey] ?? ''}
              onChange={(location: string) => setLocations(prev => ({ ...prev, [userKey]: location }))}
            />
          </div>
        ))}
        {!participants.length && <T className="tt-se tx-s cr-g3">no participants</T>}
      </div>
      <div className="jk-row right">
        <ButtonLoader
          size="small"
          type="primary"
          disabled={!changed.length}
          onClick={(setLoaderStatus) => save(setLoaderStatus, {
            locations: changed.map(({ userKey, nickname }) => ({ nickname, location: (locations[userKey] ?? '').trim() })),
          })}
        >
          <T className="tt-se">save locations</T>
        </ButtonLoader>
      </div>
      <div className="jk-col gap stretch">
        <T className="tt-se fw-bd">import from CSV</T>
        <T className="tt-se tx-s cr-g3">one participant per line: nickname,location (re-importing overwrites)</T>
        <TextArea value={csv} onChange={setCsv} rows={5} placeholder={'nickname,location\nalice,Table 12'} />
        <div className="jk-row right">
          <ButtonLoader
            size="small"
            disabled={!parseLocationsCsv(csv).length}
            onClick={async (setLoaderStatus) => {
              if (await save(setLoaderStatus, { locations: parseLocationsCsv(csv) })) {
                setCsv('');
              }
            }}
          >
            <T className="tt-se">import</T>
          </ButtonLoader>
        </div>
      </div>
    </div>
  );
};

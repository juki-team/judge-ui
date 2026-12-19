import { GroupByTimestampKey, KeyFileType } from 'types';
import { JUKI_SERVICE_V2_URL } from './commons';

export const JUDGE_API_V1 = {
  STATISTICS: {
    PROBLEM: (problemKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/statistics/problem/${problemKey}/recalculate`;
    },
  },
  PROBLEM: {
    PROBLEM: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${key}`;
    },
    PROBLEM_MEMBERS: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${key}/members`;
    },
    CREATE: () => {
      return `${JUKI_SERVICE_V2_URL}/problem`;
    },
    TEST_CASES: (problemKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${problemKey}/test-cases`;
    },
    TEST_CASES_GROUPS: (problemKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${problemKey}/test-cases-groups`;
    },
    ALL_TEST_CASES: (problemKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${problemKey}/all-test-cases`;
    },
    TEST_CASE: (problemKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${problemKey}/test-case`;
    },
    TEST_CASE_KEY_FILE: (problemKey: string, testCaseKey: string, keyFile: KeyFileType) => {
      return `${JUKI_SERVICE_V2_URL}/problem/${problemKey}/test-case/${testCaseKey}/key-file/${keyFile}`;
    },
    STATISTICS: (key: string, startsAt: number, endsAt: number, groupBy: GroupByTimestampKey[]) => {
      return `${JUKI_SERVICE_V2_URL}/statistics/problem/${key}?startsAt=${startsAt}&endsAt=${endsAt}&groupBy=${groupBy.join(',')}`;
    },
    POST_PDF: () => {
      return `${JUKI_SERVICE_V2_URL}/problem/statement-pdf`;
    },
  },
  CONTEST: {
    CREATE: () => {
      return `${JUKI_SERVICE_V2_URL}/contest`;
    },
    CONTEST: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${encodeURIComponent(key)}`;
    },
    GLOBAL: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${encodeURIComponent(key)}/global`;
    },
    CONTEST_DATA: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/data`;
    },
    REGISTER: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/register`;
    },
    SCOREBOARD: (key: string, unfrozen: boolean, official: boolean) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/scoreboard${official ? '?official=true' : ''}${unfrozen ? `${official ? '&' : '?'}state=unfrozen` : ''}`;
    },
    STATISTICS: (key: string, filters: { problemKeys: string[], languages: string[], from: number, to: number, participantsOnly: boolean }) => {
      const params = new URLSearchParams();
      if (filters.problemKeys.length) {
        params.set('problemKeys', filters.problemKeys.join(','));
      }
      if (filters.languages.length) {
        params.set('languages', filters.languages.join(','));
      }
      if (filters.from) {
        params.set('from', `${filters.from}`);
      }
      if (filters.to) {
        params.set('to', `${filters.to}`);
      }
      if (!filters.participantsOnly) {
        params.set('participantsOnly', 'false');
      }
      const query = params.toString();
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/statistics${query ? `?${query}` : ''}`;
    },
    SCOREBOARD_HISTORY: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/scoreboard-history`;
    },
    RECALCULATE_SCOREBOARD_HISTORY: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/recalculate-scoreboard-history`;
    },
    CLARIFICATION: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/clarification`;
    },
    ANSWER_CLARIFICATION: (key: string, clarificationId: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/clarification/${clarificationId}`;
    },
    LOCK_SCOREBOARD: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/lock-scoreboard`;
    },
    UNLOCK_SCOREBOARD: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/unlock-scoreboard`;
    },
    DISABLE_UPSOLVING: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/disable-upsolving`;
    },
    ENABLE_UPSOLVING: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/enable-upsolving`;
    },
    CONTEST_MEMBERS: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/members`;
    },
    STAFF_TASKS: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/staff/tasks`;
    },
    STAFF_TASK_ACTION: (key: string, taskKey: string, action: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/staff/tasks/${encodeURIComponent(taskKey)}/${action}`;
    },
    PARTICIPANTS_LOCATIONS: (key: string) => {
      return `${JUKI_SERVICE_V2_URL}/contest/${key}/participants/locations`;
    },
  },
  REJUDGE: {
    PROBLEM_COUNT: (problemJudgeKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/rejudge/problem/${problemJudgeKey}/count`;
    },
    PROBLEM: (problemJudgeKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/rejudge/problem/${problemJudgeKey}`;
    },
    CONTEST_PROBLEM: (contestKey: string, problemJudgeKey: string) => {
      return `${JUKI_SERVICE_V2_URL}/rejudge/contest/${contestKey}/problem/${problemJudgeKey}`;
    },
  },
  RANKING: {
    LIST: () => {
      return `${JUKI_SERVICE_V2_URL}/rank/list`;
    },
  },
  ACCESS_TOKEN: {
    LIST: () => {
      return `${JUKI_SERVICE_V2_URL}/access-token`;
    },
    CREATE: () => {
      return `${JUKI_SERVICE_V2_URL}/access-token`;
    },
    REVOKE: (accessTokenId: string) => {
      return `${JUKI_SERVICE_V2_URL}/access-token/${accessTokenId}`;
    },
  },
  OAUTH: {
    CLIENT: (clientId: string) => {
      return `${JUKI_SERVICE_V2_URL}/oauth/client/${encodeURIComponent(clientId)}`;
    },
    AUTHORIZE: () => {
      return `${JUKI_SERVICE_V2_URL}/oauth/authorize`;
    },
  },
};

// MCP server of JUKI (juki-service/apps/mcp, on Dokploy): Claude Desktop, Claude Code... connect to it
export const JUKI_MCP_BASE_URL = 'https://mcp.juki.app';

// one MCP server per organization: its users sign in (OAuth) on the platform of their organization
export const getJukiMcpUrl = (organizationKey: string) => `${JUKI_MCP_BASE_URL}/o/${encodeURIComponent(organizationKey)}/mcp`;

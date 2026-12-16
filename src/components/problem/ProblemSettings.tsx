'use client';

import {
  Button,
  DeleteIcon,
  InfoIIcon,
  Input,
  InputToggle,
  Modal,
  MultiSelect,
  PlusIcon,
  Select,
  T,
  UserCodeEditor,
} from 'components';
import { jukiApiManager } from 'config';
import {
  ACCEPTED_PROGRAMMING_LANGUAGES,
  CODE_LANGUAGE,
  EMPTY_TEXT_LANGUAGES,
  ONE_HOUR,
  PROBLEM_MODE,
  PROBLEM_TYPE,
  RUNNER_ACCEPTED_PROBLEM_MODES,
  RUNNER_ACCEPTED_PROBLEM_TYPES,
} from 'config/constants';
import { classNames } from 'helpers';
import { useFetcher } from 'hooks';
import { Dispatch, SetStateAction, useMemo, useRef, useState } from 'react';
import {
  CodeLanguage,
  ContentResponseType,
  JudgeDataResponseDto,
  Language,
  ProblemScoringMode,
  ProblemSettingsByProgrammingLanguageType,
  ProblemSettingsPointsByGroupsType,
  ProblemType,
  SubmissionRunStatus,
  UpsertProblemUIDTO,
  UserCodeEditorHandle,
} from 'types';
import { ProblemScoringModeInformation } from './Informations';

interface TagsProps {
  tags: string[],
  onChange: (newTags: string[]) => void,
  judgeKey: string,
}

export const Tags = ({ tags, judgeKey, onChange }: TagsProps) => {
  
  const { data } = useFetcher<ContentResponseType<JudgeDataResponseDto>>(jukiApiManager.API_V2.judge.getData({ params: { key: judgeKey } }).url);
  
  const allTags = Array.from(new Set([ ...(data?.success ? data.content.problemTags : []), ...tags ]));
  
  return (
    <div className="jk-row nowrap gap extend">
      <div className="jk-row nowrap">
        <T className="tt-se fw-bd">tags</T>&nbsp;
        <div
          data-tooltip-id="jk-tooltip"
          data-tooltip-content="to add new tags contact to the administrator"
          className="jk-row"
        >
          <InfoIIcon circle size="small" />
        </div>
        &nbsp;
        <span className="fw-bd">:</span>
      </div>
      <MultiSelect
        options={allTags.map(tag => ({ value: tag, label: <T>{tag}</T> }))}
        selectedOptions={tags.map(value => ({ value }))}
        onChange={(tags) => {
          onChange(tags.map(({ value }) => value).sort());
        }}
        expand
      />
    </div>
  );
};

const EVALUATOR_FILE_NAME = 'evaluator.cpp';

interface ProblemSettingsProps {
  problem: UpsertProblemUIDTO,
  setProblem: Dispatch<SetStateAction<UpsertProblemUIDTO>>,
  problemJudgeKey: string,
}

export const ProblemSettings = ({ problem, setProblem, problemJudgeKey }: ProblemSettingsProps) => {
  
  const [ open, setOpen ] = useState(false);
  // the interactor of an interactive problem lives where the evaluator of a dynamic one does (C++ with testlib.h)
  const isInteractive = problem.settings.type === ProblemType.INTERACTIVE;
  const sourceLanguage = isInteractive ? CodeLanguage.CPP_20 : CodeLanguage.CPP17;
  // the evaluator source is read from the editor only on save: no re-render of these settings per keystroke
  const evaluatorEditorRef = useRef<UserCodeEditorHandle<CodeLanguage>>(null);
  const initialFiles = useMemo(() => ({
    [EVALUATOR_FILE_NAME]: {
      name: EVALUATOR_FILE_NAME,
      source: problem.settings.evaluatorSource,
      language: sourceLanguage,
      index: 0,
      hidden: false,
      protected: false,
      readonly: false,
      folderPath: '',
      description: '',
      active: false,
    },
  }), [ problem.settings.evaluatorSource, sourceLanguage ]);

  const onCloseModal = () => setOpen(false);
  
  const fixPointsByGroups = (_pointsByGroups: ProblemSettingsPointsByGroupsType, toFilter?: number): ProblemSettingsPointsByGroupsType => {
    const pointsByGroups: ProblemSettingsPointsByGroupsType = {};
    let index = 1;
    Object.values(_pointsByGroups)
      .filter(a => !(a.group === 0 || a.group === toFilter))
      .sort((a, b) => a.group - b.group)
      .forEach((group) => {
        if (!Number.isNaN(+group.points) && !Number.isNaN(+group.partial)) {
          pointsByGroups[index] = {
            group: index,
            points: +group.points,
            partial: +group.partial,
            description: {
              [Language.EN]: group.description?.[Language.EN] || '',
              [Language.ES]: group.description?.[Language.ES] || '',
            },
          };
          index++;
        }
      });
    pointsByGroups[0] = {
      group: 0,
      partial: 0,
      points: 0,
      description: {
        [Language.EN]: 'Group 0 are the sample test cases which have no score.',
        [Language.ES]: 'El grupo 0 son los casos de ejemplo los cuales no tienen puntaje.',
      },
    };
    if (index === 1) {
      return {};
    }
    return pointsByGroups;
  };
  
  return (
    <div className="jk-col left stretch gap nowrap">
      <div className="jk-br-ie bc-we jk-row left jk-pg-sm">
        <Input
          value={problem.shortname}
          label={<T className="tt-se">shortname</T>}
          labelPlacement="left"
          onChange={value => setProblem(prevState => ({
            ...prevState,
            shortname: value,
          }))}
        />
      </div>
      <div className="jk-col gap left stretch bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row left nowrap gap">
          <div className="fw-bd tt-se"><T>problem scoring mode</T>:</div>
          <div><ProblemScoringModeInformation /></div>
          <Select
            options={RUNNER_ACCEPTED_PROBLEM_MODES.map(mode => ({
              value: mode,
              label: <T className="tt-se">{PROBLEM_MODE[mode].label}</T>,
            }))}
            selectedOption={{ value: problem.settings?.scoringMode }}
            onChange={({ value }) => setProblem({ ...problem, settings: { ...problem.settings, scoringMode: value } })}
            expand
          />
        </div>
        {(problem.settings.scoringMode === ProblemScoringMode.SUBTASK || problem.settings.scoringMode === ProblemScoringMode.PARTIAL) && (
          <div className="jk-row left gap">
            <div className="fw-bd tt-se nowrap"><T className="ws-np">points by groups</T>:</div>
            <div>
              <div className="jk-row jk-table-inline-header block">
                <div className="jk-row"><T className="tt-se">group</T></div>
                {problem.settings.scoringMode === ProblemScoringMode.SUBTASK && (
                  <div className="jk-row"><T className="tt-se">subtask points</T></div>
                )}
                {problem.settings.scoringMode === ProblemScoringMode.PARTIAL && (
                  <div className="jk-row"><T className="tt-se">partial points</T></div>
                )}
              </div>
              {Object.values(problem.settings.pointsByGroups).map(({ group, points, partial }) => (
                <div key={group} className="jk-row jk-table-inline-row block">
                  <div className="jk-row center">
                    <T className="tt-se">group</T>&nbsp;{group}
                    {!!group && (
                      <DeleteIcon
                        size="small"
                        className="cr-py"
                        onClick={() => setProblem({
                          ...problem,
                          settings: {
                            ...problem.settings,
                            pointsByGroups: fixPointsByGroups(problem.settings.pointsByGroups, group),
                          },
                        })}
                      />
                    )}
                  </div>
                  {problem.settings.scoringMode === ProblemScoringMode.SUBTASK && (
                    <div className="jk-row">
                      <Input
                        disabled={group === 0}
                        type="number"
                        value={points}
                        onChange={points => setProblem({
                          ...problem,
                          settings: {
                            ...problem.settings,
                            pointsByGroups: fixPointsByGroups({
                              ...problem.settings.pointsByGroups,
                              [group]: { ...problem.settings.pointsByGroups[group], points },
                            }),
                          },
                        })}
                        expand
                      />
                    </div>
                  )}
                  {problem.settings.scoringMode === ProblemScoringMode.PARTIAL && (
                    <div className="jk-row">
                      <Input
                        disabled={group === 0}
                        type="number"
                        value={partial}
                        onChange={partial => setProblem({
                          ...problem,
                          settings: {
                            ...problem.settings,
                            pointsByGroups: fixPointsByGroups({
                              ...problem.settings.pointsByGroups,
                              [group]: { ...problem.settings.pointsByGroups[group], partial },
                            }),
                          },
                        })}
                        expand
                      />
                    </div>
                  )}
                </div>
              ))}
              <div className="jk-row jk-table-inline-row block">
                <div className="jk-row"><T className="tt-se">total</T></div>
                {problem.settings.scoringMode === ProblemScoringMode.SUBTASK && (
                  <div className="jk-row">
                    {Object.values(problem.settings.pointsByGroups).reduce((sum, group) => sum + group.points, 0)}
                  </div>
                )}
                {problem.settings.scoringMode === ProblemScoringMode.PARTIAL && (
                  <div className="jk-row">
                    {Object.values(problem.settings.pointsByGroups).reduce((sum, group) => sum + group.partial, 0)}
                  </div>
                )}
              </div>
              <div className="jk-row center jk-table-inline-row block">
                <div
                  className="jk-row center extend link"
                  onClick={() => {
                    const groupIndex = Object.keys(problem.settings.pointsByGroups).length || 1;
                    setProblem({
                      ...problem,
                      settings: {
                        ...problem.settings,
                        pointsByGroups: fixPointsByGroups({
                          ...problem.settings.pointsByGroups,
                          [groupIndex]: { group: groupIndex, points: 0, partial: 0, description: EMPTY_TEXT_LANGUAGES },
                        }),
                      },
                    });
                  }}
                >
                  <PlusIcon />&nbsp;<T>add group</T>
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="jk-row left nowrap gap">
          <div className="fw-bd tt-se"><T>problem type</T>:</div>
          <Select
            options={RUNNER_ACCEPTED_PROBLEM_TYPES.map(type => ({
              value: type,
              label: (
                <div className="jk-col left">
                  <div className="jk-row extend"><T className="fw-bd tt-se">{PROBLEM_TYPE[type].label}</T></div>
                  <div className="jk-row extend"><T className="tt-se">{PROBLEM_TYPE[type].description}</T></div>
                </div>
              ),
            }))}
            selectedOption={{ value: problem.settings?.type }}
            onChange={({ value }) => setProblem({ ...problem, settings: { ...problem.settings, type: value } })}
            expand
          />
        </div>
        {(problem.settings.type === ProblemType.DYNAMIC || isInteractive) && (
          <div className="jk-row left gap">
            <div className="fw-bd tt-se"><T>{isInteractive ? 'interactor source' : 'evaluator source'}</T>:</div>
            <Button
              onClick={() => setOpen(true)}
            ><T>{isInteractive ? 'save / view interactor source' : 'save / view evaluator source'}</T></Button>
            <Modal isOpen={open} onClose={onCloseModal}>
              <div className="jk-pg-md jk-col gap nowrap">
                <div
                  className="jk-br-ie"
                  style={{
                    height: 'calc(var(--vh) * 100 - 200px)',
                    width: '100%',
                    border: '1px solid var(--cr-gy-6)',
                  }}
                >
                  <UserCodeEditor<CodeLanguage>
                    ref={evaluatorEditorRef}
                    storeKey={problemJudgeKey + (isInteractive ? '/interactor' : '/evaluator')}
                    expandPosition={{
                      // width: 'var(--screen-content-width)',
                      // height: 'calc(var(--content-height) - var(--pad-md) - var(--pad-md))',
                      width: '100vw',
                      height: 'calc(100vh - 41px)',
                      // top: 'calc(var(--top-horizontal-menu-height) + var(--pad-md))',
                      top: '41px',
                      left: '0',
                      // left: 'calc((100vw - var(--screen-content-width)) / 2)',
                    }}
                    languages={[
                      {
                        value: sourceLanguage,
                        label: CODE_LANGUAGE[sourceLanguage].label,
                      },
                    ]}
                    initialFiles={initialFiles}
                    initialFileName={EVALUATOR_FILE_NAME}
                    initialTestCases={{
                      'custom-0': {
                        in: '',
                        out: '',
                        key: 'custom-0',
                        index: 0,
                        status: SubmissionRunStatus.NONE,
                        testOut: '',
                        hidden: false,
                        withPE: true,
                        err: '',
                        sample: false,
                        log: '',
                        createdAt: 0,
                      },
                    }}
                    enableAddSampleCases
                    enableAddCustomSampleCases
                  />
                </div>
                <div className="jk-row extend gap right">
                  <Button type="secondary" onClick={onCloseModal}><T>close</T></Button>
                  <Button
                    onClick={() => {
                      const editor = evaluatorEditorRef.current;
                      // same as before: a missing evaluator file saves an empty source
                      const evaluatorSource = editor
                        ? (editor.getFiles()[EVALUATOR_FILE_NAME]?.source ?? '')
                        : problem.settings.evaluatorSource;
                      setProblem({ ...problem, settings: { ...problem.settings, evaluatorSource } });
                      onCloseModal();
                    }}
                  >
                    <T>save</T>
                  </Button>
                </div>
              </div>
            </Modal>
          </div>
        )}
      </div>
      <div className="jk-col gap left stretch bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row left nowrap gap">
          <div className="fw-bd tt-se"><T>time limit per test</T>:</div>
          <Input
            type="number"
            value={problem.settings.timeLimit}
            onChange={value => setProblem({
              ...problem,
              settings: { ...problem.settings, timeLimit: Math.max(Math.min(value, ONE_HOUR / 60 * 5), 0) },
            })}
          />
          {problem.settings.timeLimit > 1 ? <T>milliseconds</T> : <T>millisecond</T>}
        </div>
        <div className="jk-row left nowrap gap">
          <div className="fw-bd tt-se"><T>memory limit per test</T>:</div>
          <Input
            type="number"
            value={problem.settings.memoryLimit}
            onChange={value => setProblem({
              ...problem,
              settings: { ...problem.settings, memoryLimit: Math.max(Math.min(value, 2097152), 0) },
            })}
          />
          <T>KB</T>
        </div>
      </div>
      <div className="jk-col gap left stretch bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row left gap">
          <div className="fw-bd tt-se"><T>presentation error</T>:</div>
          <InputToggle
            checked={problem.settings.withPE}
            size="small"
            onChange={(value) => setProblem(prevState => ({
              ...prevState,
              settings: { ...prevState.settings, withPE: value },
            }))}
            leftLabel={
              <T className={classNames('tt-se', { 'fw-bd': !problem.settings.withPE })}>without presentation error</T>
            }
            rightLabel={
              <T className={classNames('tt-se', { 'fw-bd': problem.settings.withPE })}>with presentation error</T>
            }
          />
        </div>
      </div>
      <div className="jk-col gap left stretch bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row left nowrap gap">
          <div className="jk-row fw-bd tt-se nowrap">
            <T className="ws-np tt-se">limits by programming languages</T>:
          </div>
          <MultiSelect
            options={ACCEPTED_PROGRAMMING_LANGUAGES.map(p => ({ value: p, label: CODE_LANGUAGE[p].label }))}
            selectedOptions={Object.values(problem.settings?.byProgrammingLanguage).map?.(({ language }) => ({
              value: language,
            }))}
            onChange={(values) => {
              const byProgrammingLanguage: ProblemSettingsByProgrammingLanguageType = {};
              values.forEach((value) => {
                const language = value.value;
                byProgrammingLanguage[language] = {
                  timeLimit: problem.settings.byProgrammingLanguage?.[language]?.timeLimit || problem.settings.timeLimit,
                  memoryLimit: problem.settings.byProgrammingLanguage?.[language]?.memoryLimit
                    || problem.settings.memoryLimit,
                  language,
                };
              });
              setProblem({
                ...problem,
                settings: {
                  ...problem.settings,
                  byProgrammingLanguage,
                },
              });
            }}
            expand
          />
        </div>
        <div className="jk-row left">
          <div className="jk-row block extend gap jk-table-inline-header">
            <div style={{ maxWidth: 200 }} className="jk-row"><T>language</T></div>
            <div className="jk-row"><T>time limit per test</T></div>
            <div className="jk-row"><T>memory limit per test</T></div>
          </div>
          {Object.values(problem.settings?.byProgrammingLanguage).map(({ language }) => {
            return (
              <div className="jk-row block gap extend jk-table-inline-row" key={language}>
                <div style={{ maxWidth: 200 }} className="jk-row">
                  {CODE_LANGUAGE[language]?.label ?? language}
                </div>
                <div className="jk-row center gap nowrap">
                  <Input
                    type="number"
                    value={problem.settings.byProgrammingLanguage[language]?.timeLimit}
                    onChange={value => setProblem({
                      ...problem,
                      settings: {
                        ...problem.settings,
                        byProgrammingLanguage: {
                          ...problem.settings.byProgrammingLanguage,
                          [language]: { ...problem.settings.byProgrammingLanguage[language], timeLimit: value },
                        },
                      },
                    })}
                    expand
                  />
                  {/*{problem.settings.timeLimit > 1 ? <T>milliseconds</T> : <T>millisecond</T>}*/}
                  ms
                </div>
                <div className="jk-row center gap nowrap">
                  <Input
                    type="number"
                    value={problem.settings.byProgrammingLanguage[language]?.memoryLimit}
                    onChange={value => setProblem({
                      ...problem,
                      settings: {
                        ...problem.settings,
                        byProgrammingLanguage: {
                          ...problem.settings.byProgrammingLanguage,
                          [language]: { ...problem.settings.byProgrammingLanguage[language], memoryLimit: value },
                        },
                      },
                    })}
                    expand
                  />
                  <T>KB</T>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="jk-col gap left stretch bc-we jk-br-ie jk-pg-sm">
        <div className="jk-row left gap nowrap">
          <div className="fw-bd tt-se"><T>autor</T>:</div>
          <Input
            onChange={value => setProblem({ ...problem, author: value })}
            value={problem.author}
            expand
          />
        </div>
        <Tags tags={problem.tags} judgeKey={problem.judgeKey} onChange={tags => setProblem({ ...problem, tags })} />
      </div>
    </div>
  );
};

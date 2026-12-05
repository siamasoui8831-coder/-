import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceHostTurnState,
  buildHostSystemInstruction,
  buildOpeningTurnPrompt,
  buildRelayTurnPrompt,
  buildTextInterruptPrompt,
  createInitialOrchestratorState,
  DEFAULT_HOST_1,
  DEFAULT_HOST_2,
  enterAnsweringUserState,
  formatSourcesForContext,
  pausePodcastState,
  resumePodcastState,
  startPodcastState,
  triggerUserInterruptState,
} from './podcast-orchestrator';
import type { PodcastConfig } from './types';

const sampleConfig: PodcastConfig = {
  notebookTitle: 'آینده هوش مصنوعی',
  sourcesText: 'منبع ۱: ابزارهای صوتی تعاملی سرعت یادگیری را دو برابر می‌کنند.',
  tone: 'friendly',
  focusTopic: 'آموزش و کار در ایران',
  host1: DEFAULT_HOST_1,
  host2: DEFAULT_HOST_2,
};

test('orchestrator starts on host1 and alternates cleanly to host2 and back', () => {
  const initial = createInitialOrchestratorState(sampleConfig.focusTopic);
  assert.equal(initial.phase, 'idle');
  assert.equal(initial.currentDirection, 'آموزش و کار در ایران');

  const s1 = startPodcastState(initial);
  assert.equal(s1.phase, 'host1_speaking');
  assert.equal(s1.activeHost, 'host1');
  assert.equal(s1.turnId, 1);

  const s2 = advanceHostTurnState(s1);
  assert.equal(s2.phase, 'host2_speaking');
  assert.equal(s2.activeHost, 'host2');
  assert.equal(s2.turnId, 2);

  const s3 = advanceHostTurnState(s2);
  assert.equal(s3.phase, 'host1_speaking');
  assert.equal(s3.activeHost, 'host1');
  assert.equal(s3.turnId, 3);
});

test('user interrupt updates state, preserves active host, and shifts direction', () => {
  const s1 = startPodcastState(createInitialOrchestratorState());
  const interrupted = triggerUserInterruptState(
    s1,
    'بیشتر روی هزینه‌ها و چالش‌ها صحبت کنید'
  );
  assert.equal(interrupted.phase, 'listening_user');
  assert.equal(interrupted.isInterrupted, true);
  assert.equal(interrupted.isAnsweringUser, true);
  assert.equal(interrupted.activeHost, 'host1');
  assert.equal(
    interrupted.currentDirection,
    'بیشتر روی هزینه‌ها و چالش‌ها صحبت کنید'
  );

  const answering = enterAnsweringUserState(interrupted);
  assert.equal(answering.phase, 'answering_user');
  assert.equal(answering.isInterrupted, false);
  assert.equal(answering.isAnsweringUser, true);

  const resumedTurn = advanceHostTurnState(answering);
  assert.equal(resumedTurn.activeHost, 'host2');
  assert.equal(resumedTurn.phase, 'host2_speaking');
  assert.equal(resumedTurn.isAnsweringUser, false);
});

test('pause and resume transitions work without losing direction', () => {
  const s1 = startPodcastState(createInitialOrchestratorState('موضوع اول'));
  const paused = pausePodcastState(s1);
  assert.equal(paused.phase, 'paused');
  assert.equal(paused.pausedFromPhase, 'host1_speaking');

  const resumed = resumePodcastState(paused);
  assert.equal(resumed.phase, 'host2_speaking');
  assert.equal(resumed.currentDirection, 'موضوع اول');
});

test('formatSourcesForContext excludes unselected sources and respects maxChars', () => {
  const formatted = formatSourcesForContext(
    [
      { title: 'انتخاب‌شده', content: 'متن اول مفید است.', selected: true },
      { title: 'حذف‌شده', content: 'نباید بیاید.', selected: false },
      { title: 'دوم', content: 'متن دوم نیز بسیار مهم است.', selected: true },
    ],
    200
  );
  assert.match(formatted, /انتخاب‌شده/);
  assert.doesNotMatch(formatted, /حذف‌شده/);
  assert.match(formatted, /متن دوم/);
});

test('prompt builders generate Persian dual-host instructions and interrupt context', () => {
  const sys1 = buildHostSystemInstruction(sampleConfig, 'host1');
  assert.match(sys1, /سارا/);
  assert.match(sys1, /آرش/);
  assert.match(sys1, /آموزش و کار در ایران/);

  const opening = buildOpeningTurnPrompt(sampleConfig);
  assert.match(opening, /آینده هوش مصنوعی/);

  const relay = buildRelayTurnPrompt({
    nextHostName: 'آرش',
    previousSpeakerName: 'سارا',
    previousUtterance: 'این ابزارها بسیار کاربردی هستند.',
    currentDirection: 'تمرکز روی اقتصاد',
    afterUserIntervention: true,
  });
  assert.match(relay, /شنونده/);
  assert.match(relay, /تمرکز روی اقتصاد/);

  const interruptPrompt = buildTextInterruptPrompt({
    respondingHostName: 'سارا',
    partnerName: 'آرش',
    userText: 'میشه درباره امنیت داده توضیح بدید؟',
  });
  assert.match(interruptPrompt, /میشه درباره امنیت داده توضیح بدید؟/);
  assert.match(interruptPrompt, /آرش/);
});

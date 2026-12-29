import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from '@/core/engine/engine';
import type { Focus } from '@/core/engine/focus';
import { nextNewSkill, pickFor, type SessionEntry } from '@/core/engine/selection';
import { failed, makeAttempt, testContent } from '@/core/engine/testFixtures';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine(testContent);
});

const day = (n: number) => `2026-01-0${n}T10:00:00.000Z`;
const random = () => 0.5;

const entry = (focus: string, overrides: Partial<SessionEntry> = {}): SessionEntry => ({
  templateId: `t/${focus}-a`,
  skillIds: [`t/${focus}`],
  focusSkillId: `t/${focus}`,
  scaffold: 'compose',
  reason: 'due',
  performance: 'fluent',
  ...overrides,
});

describe('skill status and scaffold', () => {
  it('starts new at copy and becomes learning after an attempt', () => {
    const state = engine.replay([]);
    expect(state.skills.get('t/loop')).toMatchObject({ status: 'new', scaffold: 'copy' });
    engine.apply(state, makeAttempt({ templateId: 't/loop-a', scaffold: 'copy' }));
    expect(state.skills.get('t/loop')?.status).toBe('learning');
  });

  it('moves up a level after two first-try passes in a row', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', scaffold: 'copy' }),
      makeAttempt({ templateId: 't/loop-b', scaffold: 'copy' }),
    ]);
    expect(state.skills.get('t/loop')?.scaffold).toBe('fill');
  });

  it('drops one level below the attempted scaffold on a fail', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', mode: 'placement' }),
      makeAttempt({ templateId: 't/loop-a', ...failed }),
    ]);
    expect(state.skills.get('t/loop')?.scaffold).toBe('fill');
  });

  describe('on a missed harder or combined exercise', () => {
    const scaffolds = (attempts: ReturnType<typeof makeAttempt>[]) => {
      const { skills } = engine.replay(attempts);
      return ['t/loop', 't/enum', 't/fstr'].map((id) => skills.get(id)?.scaffold);
    };
    const pass = (templateId: string) => makeAttempt({ templateId });
    const miss = (templateId: string) => makeAttempt({ templateId, ...failed });

    it('stays at compose after one miss', () => {
      expect(scaffolds([pass('t/loop-a'), miss('t/loop-b')])[0]).toBe('compose');
      const combined = [pass('t/enum-a'), pass('t/fstr-a'), miss('t/enum-fstr')];
      expect(scaffolds(combined).slice(1)).toEqual(['compose', 'compose']);
    });

    it('drops if the next one is missed too, whatever its difficulty', () => {
      const start = [pass('t/loop-a'), miss('t/loop-b')];
      expect(scaffolds([...start, miss('t/loop-a')])[0]).toBe('fill');
      expect(scaffolds([...start, miss('t/loop-b')])[0]).toBe('fill');
    });

    it('is forgiven again after a pass', () => {
      const attempts = [pass('t/loop-a'), miss('t/loop-b'), pass('t/loop-a'), miss('t/loop-b')];
      expect(scaffolds(attempts)[0]).toBe('compose');
    });

    it('never drops for combined exercises, however many are missed', () => {
      const start = [pass('t/enum-a'), pass('t/fstr-a')];
      const misses = [miss('t/enum-fstr'), miss('t/enum-fstr'), miss('t/enum-fstr')];
      expect(scaffolds([...start, ...misses]).slice(1)).toEqual(['compose', 'compose']);
    });

    it("doesn't count a combined miss against the next harder one", () => {
      const attempts = [pass('t/loop-a'), pass('t/fstr-a'), miss('t/loop-fstr')];
      expect(scaffolds([...attempts, miss('t/loop-b')])[0]).toBe('compose');
      expect(scaffolds([...attempts, miss('t/loop-b'), miss('t/loop-b')])[0]).toBe('fill');
    });

    it('is forgiven again after dropping and climbing back', () => {
      const fill = (templateId: string) => makeAttempt({ templateId, scaffold: 'fill' });
      const dropped = [pass('t/loop-a'), miss('t/loop-b'), miss('t/loop-b')];
      const back = [...dropped, fill('t/loop-a'), fill('t/loop-b')];
      expect(scaffolds(dropped)[0]).toBe('fill');
      expect(scaffolds(back)[0]).toBe('compose');
      expect(scaffolds([...back, miss('t/loop-b')])[0]).toBe('compose');
    });
  });

  it('needs 3 fluent compose attempts on 2 templates over 3 days for mastery', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', startedAt: day(1) }),
      makeAttempt({ templateId: 't/loop-a', startedAt: day(2) }),
    ]);
    expect(state.skills.get('t/loop')?.status).toBe('learning');

    const sameDay = engine.apply(state, makeAttempt({ templateId: 't/loop-b', startedAt: day(2) }));
    expect(sameDay.changes).toEqual([]);

    const { changes } = engine.apply(
      state,
      makeAttempt({ templateId: 't/loop-b', startedAt: day(3) }),
    );
    expect(changes).toContainEqual(
      expect.objectContaining({ skillId: 't/loop', fromStatus: 'learning', toStatus: 'mastered' }),
    );
  });

  it('only calibrates typing speed on warm-ups', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', mode: 'warmup', scaffold: 'copy', targetChars: 40 }),
    ]);
    expect(state.skills.get('t/loop')?.status).toBe('new');
    expect(state.cps).not.toBe(3.5);
  });

  it('rebuilds the same state from the log as from incremental updates', () => {
    const attempts = [
      makeAttempt({ templateId: 't/loop-a', scaffold: 'copy', startedAt: day(1) }),
      makeAttempt({ templateId: 't/loop-b', ...failed, startedAt: day(2) }),
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(3) }),
    ];
    const incremental = engine.replay([]);
    for (const a of attempts) {
      engine.apply(incremental, a);
    }
    expect(engine.replay(attempts)).toEqual(incremental);
  });
});

describe('placement', () => {
  it('remembers that placement was taken, even if every exercise was missed', () => {
    expect(engine.replay([makeAttempt({ templateId: 't/loop-a' })]).placementTaken).toBe(false);
    const missed = makeAttempt({ templateId: 't/loop-a', mode: 'placement', ...failed });
    expect(engine.replay([missed]).placementTaken).toBe(true);
  });

  it('retakes only the skills still new', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/comp-a', mode: 'placement' }),
      makeAttempt({ templateId: 't/dictcomp-a', mode: 'placement', ...failed }),
    ]);
    const tested: string[] = [];
    const entries: SessionEntry[] = [];
    let pick = engine.pickPlacement(state, { entries, random });
    while (pick) {
      tested.push(pick.focusSkillId);
      entries.push(entry(pick.focusSkillId.slice(2), { templateId: pick.template.id }));
      pick = engine.pickPlacement(state, { entries, random });
    }
    expect(tested.sort()).toEqual(['t/dictcomp', 't/enum', 't/fstr']);
  });

  it('marks every prerequisite of a passed skill as known', () => {
    const state = engine.replay([makeAttempt({ templateId: 't/dictcomp-a', mode: 'placement' })]);
    for (const id of ['t/comp', 't/loop']) {
      expect(state.skills.get(id)).toMatchObject({
        placedKnown: true,
        scaffold: 'compose',
        status: 'learning',
      });
    }
    expect(state.skills.get('t/enum')?.status).toBe('new');
  });

  it('leaves a missed skill new, so it is introduced from the start later', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/dictcomp-a', mode: 'placement', ...failed }),
    ]);
    expect(state.skills.get('t/dictcomp')).toMatchObject({
      status: 'new',
      scaffold: 'copy',
      card: null,
    });
    const pick = engine.pickNext(state, { now: new Date(day(2)), entries: [], random });
    expect(pick).toMatchObject({ focusSkillId: 't/loop', reason: 'introduce' });
  });

  it('tests the deepest skill first and skips what builds on a failed skill', () => {
    const state = engine.replay([]);
    expect(engine.pickPlacement(state, { entries: [], random })?.focusSkillId).toBe('t/dictcomp');

    const afterFail = engine.pickPlacement(state, {
      entries: [entry('dictcomp', { performance: 'fail' }), entry('comp', { performance: 'fail' })],
      random,
    });
    expect(afterFail?.focusSkillId).toBe('t/enum');
  });
});

describe('nextNewSkill', () => {
  const next = (attempts: Parameters<Engine['replay']>[0], now: string) =>
    nextNewSkill(engine.replay(attempts), testContent, new Date(now))?.skillId ?? null;

  it('is the first skill for a brand-new learner', () => {
    expect(next([], day(1))).toBe('t/loop');
  });

  it('is the next unlocked skill, and none once two were started that day', () => {
    const one = [makeAttempt({ templateId: 't/loop-a', startedAt: day(1) })];
    expect(next(one, day(1))).toBe('t/fstr');
    const two = [...one, makeAttempt({ templateId: 't/fstr-a', startedAt: day(1) })];
    expect(next(two, day(1))).toBeNull();
    expect(next(two, day(2))).toBe('t/enum');
  });
});

describe('pickNext', () => {
  const now = new Date(day(9));

  it('introduces the first unlocked new skill at copy for a brand-new learner', () => {
    const pick = engine.pickNext(engine.replay([]), { now, entries: [], random });
    expect(pick).toMatchObject({ focusSkillId: 't/loop', scaffold: 'copy', reason: 'introduce' });
  });

  it('warms up at copy level, then reviews due skills', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(1), mode: 'placement' }),
      makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
    ]);
    const warmup = engine.pickNext(state, { now, entries: [], random });
    /* fstr (placed, not due yet) warms up; loop (failed, due) is saved for review */
    expect(warmup).toMatchObject({ reason: 'warmup', scaffold: 'copy', focusSkillId: 't/fstr' });

    const entries = [
      entry('loop', { reason: 'warmup', scaffold: 'copy' }),
      entry('fstr', { reason: 'warmup', scaffold: 'copy' }),
    ];
    expect(engine.pickNext(state, { now, entries, random })).toMatchObject({
      reason: 'due',
      focusSkillId: 't/loop',
    });
  });

  it('warms up on skills that are not due before ones that are', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(8), mode: 'placement' }),
      makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
    ]);
    const warmup = engine.pickNext(state, { now: new Date(day(8)), entries: [], random });
    expect(warmup).toMatchObject({ reason: 'warmup', focusSkillId: 't/fstr' });
  });

  it('does not repeat a template within a session when there is another', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
    ]);
    const entries = [entry('loop', { templateId: 't/loop-b', reason: 'warmup', scaffold: 'copy' })];
    for (let i = 0; i < 10; i++) {
      expect(engine.pickNext(state, { now, entries, random: Math.random })?.template.id).not.toBe(
        't/loop-b',
      );
    }
  });

  it('never repeats the last template when the session has used them all', () => {
    /* loop-b was the last one practiced; both have been used this session */
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-b', startedAt: day(1), ...failed }),
    ]);
    const avoid = new Set(['t/loop-a', 't/loop-b']);
    for (let i = 0; i < 10; i++) {
      const pick = pickFor(state, testContent, 't/loop', 'copy', 'due', Math.random, { avoid });
      expect(pick?.template.id).toBe('t/loop-a');
    }
  });

  describe('at compose level', () => {
    const template = (id: string, difficulty: number) => ({
      ...testContent.templates[0]!,
      id: `t/${id}`,
      difficulty,
    });
    const easy = ['e1', 'e2', 'e3', 'e4'].map((id) => template(id, 850));
    const pack = (...harder: ReturnType<typeof template>[]) => ({
      ...testContent,
      templates: [...easy, ...harder],
    });
    const wrote = (id: string, overrides = {}) => ({
      ...makeAttempt({ templateId: 't/loop-a', ...overrides }),
      templateId: `t/${id}`,
    });
    const pickAfter = async (
      content: typeof testContent,
      attempts: ReturnType<typeof makeAttempt>[],
    ) => {
      const state = (await createEngine(content)).replay(attempts);
      return pickFor(state, content, 't/loop', 'compose', 'due', random)?.template.id;
    };

    it('picks a harder template after every second pass in a row', async () => {
      const content = pack(template('hard', 975));
      const easyId = expect.stringMatching(/^t\/e/);
      expect(await pickAfter(content, [])).toEqual(easyId);
      expect(await pickAfter(content, [wrote('e1')])).toEqual(easyId);
      expect(await pickAfter(content, [wrote('e1'), wrote('e2')])).toBe('t/hard');
      expect(await pickAfter(content, [wrote('e1'), wrote('e2'), wrote('hard')])).toEqual(easyId);
    });

    it('starts the count again after a miss', async () => {
      const content = pack(template('hard', 975));
      const attempts = [wrote('e1'), wrote('e2', failed), wrote('e3')];
      expect(await pickAfter(content, attempts)).toMatch(/^t\/e/);
    });

    it('picks the harder template seen least', async () => {
      const content = pack(template('hard', 975), template('harder', 1100));
      const attempts = ['e1', 'e2', 'hard', 'e3', 'e4', 'e1'].map((id) => wrote(id));
      expect(await pickAfter(content, attempts)).toBe('t/harder');
    });

    it('leaves out templates far beyond the learner', async () => {
      const content = pack(template('extreme', 1400));
      expect(await pickAfter(content, [wrote('e1'), wrote('e2')])).toMatch(/^t\/e/);
    });

    it('prefers a template not seen yet over an equally hard one', async () => {
      const attempts = ['e1', 'e2', 'e3'].map((id) => wrote(id));
      expect(await pickAfter(pack(), attempts)).toBe('t/e4');
    });
  });

  it('brings a failed skill back after two other exercises', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', mode: 'placement', startedAt: day(8) }),
      makeAttempt({ templateId: 't/fstr-a', mode: 'placement', startedAt: day(8) }),
    ]);
    const soon = new Date(day(8));
    const failedLoop = entry('loop', { performance: 'fail' });
    expect(
      engine.pickNext(state, { now: soon, entries: [failedLoop, entry('fstr')], random })?.reason,
    ).not.toBe('retry');
    expect(
      engine.pickNext(state, {
        now: soon,
        entries: [failedLoop, entry('fstr'), entry('enum')],
        random,
      }),
    ).toMatchObject({ reason: 'retry', focusSkillId: 't/loop' });
  });

  it('introduces at most one new skill per session', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', mode: 'placement', startedAt: day(8) }),
    ]);
    const soon = new Date(day(8));
    const warmups = [
      entry('loop', { reason: 'warmup', scaffold: 'copy' }),
      entry('loop', { reason: 'warmup', scaffold: 'copy' }),
    ];
    const first = engine.pickNext(state, { now: soon, entries: warmups, random });
    expect(first?.reason).toBe('introduce');

    const introduced = entry(first!.focusSkillId.slice(2), {
      reason: 'introduce',
      scaffold: 'compose',
    });
    const next = engine.pickNext(state, { now: soon, entries: [...warmups, introduced], random });
    expect(next?.reason).toBe('ahead');
  });

  it('warms up once in a 5-minute session', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(1), mode: 'placement' }),
      makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
    ]);
    const short = { lengthMs: 5 * 60_000, remainingMs: 4 * 60_000 };
    const entries = [entry('fstr', { reason: 'warmup', scaffold: 'copy' })];
    expect(engine.pickNext(state, { now, entries, random, session: short })).toMatchObject({
      reason: 'due',
      focusSkillId: 't/loop',
    });
  });

  it('does not start a new skill with under 2 minutes left, but finishes one begun', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', mode: 'placement', startedAt: day(8) }),
    ]);
    const soon = new Date(day(8));
    const late = { lengthMs: 5 * 60_000, remainingMs: 90_000 };
    const warmup = [entry('loop', { reason: 'warmup', scaffold: 'copy' })];
    expect(
      engine.pickNext(state, { now: soon, entries: warmup, random, session: late })?.reason,
    ).toBe('ahead');

    const begun = entry('enum', { reason: 'introduce', scaffold: 'copy' });
    expect(
      engine.pickNext(state, { now: soon, entries: [...warmup, begun], random, session: late }),
    ).toMatchObject({ reason: 'introduce', focusSkillId: 't/enum' });
  });

  it('introduces at most two new skills a day across sessions', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a', startedAt: day(8) }),
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(8) }),
    ]);
    const warmups = [
      entry('loop', { reason: 'warmup', scaffold: 'copy' }),
      entry('fstr', { reason: 'warmup', scaffold: 'copy' }),
    ];
    const sameDay = new Date(Date.parse(day(8)) + 60 * 60_000);
    expect(engine.pickNext(state, { now: sameDay, entries: warmups, random })?.reason).toBe(
      'ahead',
    );
    expect(
      engine.pickNext(state, { now: new Date(day(9)), entries: warmups, random })?.reason,
    ).toBe('introduce');
  });

  it('does not count skills known from placement as introduced', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/enum-a', mode: 'placement', startedAt: day(8) }),
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(8) }),
    ]);
    expect(state.skills.get('t/enum')?.introducedAt).toBeNull();
    expect(state.skills.get('t/loop')?.introducedAt).toBeNull();
    expect(state.skills.get('t/fstr')?.introducedAt).toBe(day(8));
  });

  it('only combines skills that are already learned', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/enum-a', mode: 'placement', startedAt: day(8) }),
    ]);
    for (let i = 0; i < 10; i++) {
      const pick = engine.pickNext(state, { now, entries: [], random: Math.random });
      expect(pick?.template.id).not.toBe('t/enum-fstr');
    }
  });

  it('parks a started skill until its prerequisites reach compose', () => {
    /* comp was practiced and failed, but loop (its prerequisite) is still new */
    const state = engine.replay([makeAttempt({ templateId: 't/comp-a', ...failed })]);
    expect(state.skills.get('t/comp')?.status).toBe('learning');
    for (let i = 0; i < 10; i++) {
      const pick = engine.pickNext(state, { now, entries: [], random: Math.random });
      expect(pick).toMatchObject({ focusSkillId: 't/loop', reason: 'introduce' });
    }

    engine.apply(state, makeAttempt({ templateId: 't/loop-a', startedAt: day(1) }));
    const entries = [
      entry('fstr', { reason: 'warmup', scaffold: 'copy' }),
      entry('fstr', { reason: 'warmup', scaffold: 'copy' }),
    ];
    expect(engine.pickNext(state, { now, entries, random })).toMatchObject({
      focusSkillId: 't/comp',
      reason: 'due',
    });
  });

  describe('with a focus', () => {
    const skill = (id: string): Focus => ({ kind: 'skill', skillId: `t/${id}` });
    const warmup = (id: string) => entry(id, { reason: 'warmup', scaffold: 'copy' });

    it('sticks to one skill, even when another is due', () => {
      const state = engine.replay([
        makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
        makeAttempt({ templateId: 't/fstr-a', startedAt: day(8) }),
      ]);
      const entries = [warmup('loop'), warmup('loop')];
      for (let i = 0; i < 6; i++) {
        const pick = engine.pickNext(state, { now, entries, random, focus: skill('fstr') });
        expect(pick?.focusSkillId).toBe('t/fstr');
        entries.push(entry('fstr', { templateId: pick!.template.id, reason: pick!.reason }));
      }
    });

    it('warms up outside the focus', () => {
      const state = engine.replay([
        makeAttempt({ templateId: 't/fstr-a', mode: 'placement', startedAt: day(8) }),
        makeAttempt({ templateId: 't/loop-a', startedAt: day(1), ...failed }),
      ]);
      const soon = new Date(day(8));
      const pick = engine.pickNext(state, { now: soon, entries: [], random, focus: skill('fstr') });
      expect(pick).toMatchObject({ reason: 'warmup', focusSkillId: 't/loop' });
    });

    it('starts a chosen new skill despite the daily cap and time left', () => {
      const state = engine.replay([
        makeAttempt({ templateId: 't/loop-a', startedAt: day(8) }),
        makeAttempt({ templateId: 't/fstr-a', startedAt: day(8) }),
      ]);
      const pick = engine.pickNext(state, {
        now: new Date(Date.parse(day(8)) + 60 * 60_000),
        entries: [warmup('loop'), warmup('fstr')],
        random,
        session: { lengthMs: 10 * 60_000, remainingMs: 60_000 },
        focus: skill('enum'),
      });
      expect(pick).toMatchObject({ reason: 'introduce', focusSkillId: 't/enum' });
    });

    it('practices a started skill whose prerequisites are not ready, but not a new one', () => {
      const state = engine.replay([makeAttempt({ templateId: 't/comp-a', ...failed })]);
      const ctx = { now, entries: [], random };
      expect(engine.pickNext(state, { ...ctx, focus: skill('comp') })?.focusSkillId).toBe('t/comp');
      expect(engine.pickNext(state, { ...ctx, focus: skill('enum') })).toBeNull();
    });

    it('covers a whole area, and introduces one new skill a session there', async () => {
      const inArea = new Set(['t/loop', 't/enum', 't/comp']);
      const areaEngine = await createEngine({
        ...testContent,
        skills: testContent.skills.map((s) => ({ ...s, group: inArea.has(s.id) ? 'A' : 'B' })),
      });
      const state = areaEngine.replay([
        makeAttempt({ templateId: 't/loop-a', mode: 'placement', startedAt: day(8) }),
      ]);
      const ctx = { now: new Date(day(8)), random, focus: { kind: 'area', area: 'A' } } as const;
      const entries = [warmup('loop'), warmup('loop')];
      const first = areaEngine.pickNext(state, { ...ctx, entries });
      expect(first).toMatchObject({ reason: 'introduce', focusSkillId: 't/enum' });
      entries.push(entry('enum', { reason: 'introduce' }));
      const next = areaEngine.pickNext(state, { ...ctx, entries });
      expect(next).toMatchObject({ reason: 'ahead', focusSkillId: 't/loop' });
    });
  });

  it('makes a skill due now when its idiom is missed', () => {
    const state = engine.replay([
      makeAttempt({ templateId: 't/enum-a', mode: 'placement', startedAt: day(1) }),
      makeAttempt({ templateId: 't/fstr-a', startedAt: day(2), idiomFlags: ['t.range-len'] }),
    ]);
    expect(state.skills.get('t/enum')?.card?.dueAt.toISOString()).toBe(day(2));
  });
});

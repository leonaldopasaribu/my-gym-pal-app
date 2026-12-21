import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchWorkoutCount,
  fetchWorkoutDates,
  fetchWorkouts,
  WORKOUTS_PAGE_SIZE,
} from './gym-store';

const supabaseMocks = vi.hoisted(() => ({
  from: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: supabaseMocks.from,
  },
}));

function makeDbWorkoutRow(index: number) {
  return {
    id: `wo-${index}`,
    user_id: 'user-1',
    exercise_id: 'ex-1',
    date: '2026-12-21',
    sets: [{ id: 's-1', reps: 10, weight: 50 }],
    note: null,
    created_at: '2026-12-21T10:00:00Z',
  };
}

describe('fetchWorkouts', () => {
  beforeEach(() => {
    supabaseMocks.from.mockReset();
  });

  it('should paginate across multiple 1000-row batches when user has more than 1000 workouts', async () => {
    const firstBatch = Array.from({ length: WORKOUTS_PAGE_SIZE }, (_, i) =>
      makeDbWorkoutRow(i)
    );
    const secondBatch = Array.from({ length: 250 }, (_, i) =>
      makeDbWorkoutRow(WORKOUTS_PAGE_SIZE + i)
    );
    const rangeSpy = vi
      .fn()
      .mockResolvedValueOnce({ data: firstBatch, error: null })
      .mockResolvedValueOnce({ data: secondBatch, error: null });

    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      range: rangeSpy,
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    supabaseMocks.from.mockReturnValue(builder);

    const rows = await fetchWorkouts('user-1');

    expect(rows).toHaveLength(1250);
    expect(rangeSpy).toHaveBeenCalledTimes(2);
    expect(rangeSpy).toHaveBeenNthCalledWith(1, 0, WORKOUTS_PAGE_SIZE - 1);
    expect(rangeSpy).toHaveBeenNthCalledWith(
      2,
      WORKOUTS_PAGE_SIZE,
      WORKOUTS_PAGE_SIZE * 2 - 1
    );
  });

  it('should execute a single limited query when limit is within page size', async () => {
    const limitSpy = vi.fn().mockResolvedValue({
      data: [makeDbWorkoutRow(0), makeDbWorkoutRow(1)],
      error: null,
    });
    const rangeSpy = vi.fn();

    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: limitSpy,
      range: rangeSpy,
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    supabaseMocks.from.mockReturnValue(builder);

    const rows = await fetchWorkouts('user-1', 10);

    expect(rows).toHaveLength(2);
    expect(limitSpy).toHaveBeenCalledWith(10);
    expect(rangeSpy).not.toHaveBeenCalled();
  });

  it('should filter by sinceDate when fetching a recent date window', async () => {
    const gteSpy = vi.fn();
    const rangeSpy = vi.fn().mockResolvedValue({
      data: [makeDbWorkoutRow(0)],
      error: null,
    });

    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      gte: gteSpy,
      range: rangeSpy,
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    gteSpy.mockReturnValue(builder);
    supabaseMocks.from.mockReturnValue(builder);

    const rows = await fetchWorkouts('user-1', undefined, '2026-11-22');

    expect(rows).toHaveLength(1);
    expect(gteSpy).toHaveBeenCalledWith('date', '2026-11-22');
  });
});

describe('fetchWorkoutDates', () => {
  beforeEach(() => {
    supabaseMocks.from.mockReset();
  });

  it('should select only date column paginate past 1000 rows and deduplicate dates', async () => {
    const firstBatch = Array.from({ length: WORKOUTS_PAGE_SIZE }, (_, i) => ({
      date: i % 2 === 0 ? '2026-12-21' : '2026-12-20',
    }));
    const secondBatch = [{ date: '2026-12-19' }, { date: '2026-12-20' }];
    const selectSpy = vi.fn();
    const rangeSpy = vi
      .fn()
      .mockResolvedValueOnce({ data: firstBatch, error: null })
      .mockResolvedValueOnce({ data: secondBatch, error: null });

    const builder = {
      select: selectSpy,
      eq: vi.fn(),
      order: vi.fn(),
      range: rangeSpy,
    };
    selectSpy.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    supabaseMocks.from.mockReturnValue(builder);

    const dates = await fetchWorkoutDates('user-1');

    expect(selectSpy).toHaveBeenCalledWith('date');
    expect(rangeSpy).toHaveBeenCalledTimes(2);
    expect(dates).toEqual(['2026-12-21', '2026-12-20', '2026-12-19']);
  });
});

describe('fetchWorkoutCount', () => {
  beforeEach(() => {
    supabaseMocks.from.mockReset();
  });

  it('should return exact session count above 1000 using head count query', async () => {
    const eqSpy = vi.fn().mockResolvedValue({ count: 1284, error: null });
    const selectSpy = vi.fn().mockReturnValue({ eq: eqSpy });
    supabaseMocks.from.mockReturnValue({ select: selectSpy });

    const total = await fetchWorkoutCount('user-1');

    expect(total).toBe(1284);
    expect(selectSpy).toHaveBeenCalledWith('id', {
      count: 'exact',
      head: true,
    });
    expect(eqSpy).toHaveBeenCalledWith('user_id', 'user-1');
  });
});

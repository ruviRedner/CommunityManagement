import {
  MAX_MONEY,
  MAX_AGOROT,
  MoneyError,
  MONEY_UNAVAILABLE,
  toAgorot,
  amountToAgorot,
  fromAgorot,
  addAgorot,
  subtractAgorot,
  isMoneyAmount,
  sumAmounts,
  trySumAmounts,
  formatMoney,
  formatAmount,
  type Charge,
} from '@community-management/shared-types';
// Pure frontend calculations are exercised through the existing Jest runner.
// eslint-disable-next-line @nx/enforce-module-boundaries
import { getMemberOpenDebts } from '../../../client/src/utils/get-member-open-debts';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { groupChargesByPayer } from '../../../client/src/utils/group-charges-by-payer';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { DashboardService } from '../../../server/src/app/modules/dashboard/dashboard.service';

describe('exact money primitives', () => {
  it.each([
    [1, '100'],
    [1.01, '101'],
    [1.1, '110'],
    [1.15, '115'],
    [1.25, '125'],
    [MAX_MONEY, '99999999999999'],
  ])('converts %s without binary rounding', (amount, expected) => {
    expect(amountToAgorot(amount)).toBe(BigInt(expected));
    expect(fromAgorot(BigInt(expected))).toBe(amount);
    expect(isMoneyAmount(amount)).toBe(true);
  });
  it.each([
    1.005,
    1.234,
    1.1 + 2.2,
    '1',
    null,
    undefined,
    NaN,
    Infinity,
    -Infinity,
    0,
    -1,
    0.99,
    1e12,
    MAX_MONEY + 0.01,
  ])('rejects unsupported amount %s', (value) => {
    expect(isMoneyAmount(value)).toBe(false);
    expect(() => amountToAgorot(value)).toThrow(MoneyError);
    expect(formatAmount(value)).toBe(MONEY_UNAVAILABLE);
  });
  it('adds, subtracts and formats exactly', () => {
    expect(sumAmounts([1.1, 2.2])).toBe(3.3);
    expect(sumAmounts(Array(1000).fill(1.01))).toBe(1010);
    expect(fromAgorot(subtractAgorot(BigInt(330), BigInt(120)))).toBe(2.1);
    expect(fromAgorot(subtractAgorot(BigInt(120), BigInt(330)))).toBe(-2.1);
    expect(sumAmounts([])).toBe(0);
    expect(Object.is(fromAgorot(toAgorot(-0)), -0)).toBe(false);
    expect(formatMoney(0)).toBe('₪0');
    expect(formatMoney(-0)).toBe('₪0');
    expect(formatMoney(12)).toBe('₪12');
    expect(formatMoney(12.3)).toBe('₪12.30');
    expect(formatMoney(1234.56)).toBe('₪1,234.56');
    expect(formatMoney(-12.3)).toBe('-₪12.30');
    expect(formatMoney(0.01)).toBe('₪0.01');
    expect(formatMoney(MAX_MONEY)).toBe('₪999,999,999,999.99');
    expect(formatMoney(1.005)).toBe(MONEY_UNAVAILABLE);
  });
  it('checks individual units and aggregate bounds without partial totals', () => {
    expect(fromAgorot(MAX_AGOROT)).toBe(MAX_MONEY);
    expect(fromAgorot(-MAX_AGOROT)).toBe(-MAX_MONEY);
    expect(() => fromAgorot(MAX_AGOROT + BigInt(1))).toThrow(MoneyError);
    expect(() => addAgorot(MAX_AGOROT, BigInt(1))).toThrow(MoneyError);
    expect(() => subtractAgorot(-MAX_AGOROT, BigInt(1))).toThrow(MoneyError);
    expect(() => sumAmounts([MAX_MONEY, 1])).toThrow(MoneyError);
    expect(trySumAmounts([1.1, 1.005, 2.2])).toBeNull();
    expect(trySumAmounts([MAX_MONEY, 1])).toBeNull();
  });
});

const charge = (id: string, amount: number, status = 'pending') =>
  ({
    _id: 'charge',
    amount,
    status,
    payerType: 'member',
    memberId: {
      _id: id,
      firstName: 'Test',
      lastName: 'Member',
      phone: '0501234567',
    },
  }) as Charge;

it('keeps frontend debt views consistent and isolates unsupported payers', () => {
  const charges = [
    charge('a', 1.1),
    charge('a', 2.2),
    charge('a', 12, 'paid'),
    charge('b', 1.005),
    charge('b', 1),
    charge('c', MAX_MONEY),
    charge('c', 1),
  ];
  expect([...getMemberOpenDebts(charges)]).toEqual([
    ['a', 3.3],
    ['b', null],
    ['c', null],
  ]);
  expect(
    groupChargesByPayer(charges).map(({ payerId, totalPendingAmount }) => [
      payerId,
      totalPendingAmount,
    ]),
  ).toEqual([
    ['a', 3.3],
    ['b', null],
    ['c', null],
  ]);
});

it.each([false, true])(
  'closes projected bounded dashboard cursors (invalid=%s)',
  async (invalid) => {
    const cursors: { close: jest.Mock }[] = [];
    const select = jest.fn();
    const cursorOptions = jest.fn();
    const model = {
      find: jest.fn(() => ({
        select: (projection: unknown) => {
          select(projection);
          return {
            lean: () => ({
              cursor: (options: unknown) => {
                cursorOptions(options);
                const cursor = {
                  close: jest.fn().mockResolvedValue(undefined),
                  async *[Symbol.asyncIterator]() {
                    yield { amount: invalid ? 1.005 : 1.1 };
                  },
                };
                cursors.push(cursor);
                return cursor;
              },
            }),
          };
        },
      })),
    };
    const service = new DashboardService(
      model as never,
      model as never,
      { countDocuments: () => ({ exec: async () => 1 }) } as never,
    );
    if (invalid) await expect(service.getSummary()).rejects.toThrow(MoneyError);
    else
      await expect(service.getSummary()).resolves.toEqual({
        balance: 0,
        openDebts: 1.1,
        paidIncome: 1.1,
        expenses: 1.1,
        membersCount: 1,
      });
    expect(cursors).toHaveLength(invalid ? 1 : 3);
    for (const cursor of cursors) expect(cursor.close).toHaveBeenCalledTimes(1);
    for (const [projection] of select.mock.calls)
      expect(projection).toEqual({ amount: 1, _id: 0 });
    for (const [options] of cursorOptions.mock.calls)
      expect(options).toEqual({ batchSize: 100 });
  },
);

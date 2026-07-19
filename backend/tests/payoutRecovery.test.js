const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { User, Sale, WithdrawalRequest, PayoutLedger } = require('../src/models');
const {
  AdvancePayoutService,
  ReconciliationService,
  WithdrawalService,
  PayoutRecoveryService,
} = require('../src/services');

describe('PayoutRecoveryService — Failed Payout Recovery', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let testUser;

  beforeEach(async () => {
    testUser = await User.create({
      name: 'Recovery User',
      email: 'recovery@example.com',
    });

    // Create and approve a sale to get balance
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'RecBrand',
      earnings: 100000, // ₹1000
      status: 'pending',
    });

    await AdvancePayoutService.processAdvanceForSale(sale._id);
    await ReconciliationService.reconcile(sale._id.toString(), 'approved');
    // Balance = 100000
  });

  test('failed payout should credit amount back to user', async () => {
    // Make a withdrawal
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      50000 // ₹500
    );

    // Balance after withdrawal: 50000
    let user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(50000);

    // Simulate gateway failure
    const result = await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'failed'
    );

    expect(result.recovered).toBe(true);
    expect(result.amountRecovered).toBe(50000);

    // Balance restored: 50000 + 50000 = 100000
    user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(100000);
  });

  test('failed payout should reset 24hr restriction', async () => {
    // Make a withdrawal
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      30000
    );

    // User should be blocked from another withdrawal
    await expect(
      WithdrawalService.requestWithdrawal(testUser._id.toString(), 10000)
    ).rejects.toMatchObject({ statusCode: 429 });

    // Simulate failure → triggers recovery
    await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'failed'
    );

    // lastWithdrawalAt should be reset (no prior successful withdrawal)
    const user = await User.findById(testUser._id);
    expect(user.lastWithdrawalAt).toBeNull();

    // Now user should be able to withdraw again immediately
    const newWithdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      20000
    );
    expect(newWithdrawal).toBeDefined();
    expect(newWithdrawal.amount).toBe(20000);
  });

  test('should guard against double recovery (409)', async () => {
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      25000
    );

    // First recovery
    await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'failed'
    );

    // Second recovery attempt — should fail
    await expect(
      PayoutRecoveryService.processPayoutStatus(
        withdrawal._id.toString(),
        'failed'
      )
    ).rejects.toMatchObject({
      statusCode: 409,
      message: expect.stringContaining('Invalid status transition'),
    });

    // Balance should only be credited once
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(100000); // Original balance restored once
  });

  test('completed payout should not trigger recovery', async () => {
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      40000
    );

    const result = await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'completed'
    );

    expect(result.recovered).toBe(false);

    // Balance stays deducted
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(60000);
  });

  test('cancelled payout also triggers recovery', async () => {
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      35000
    );

    const result = await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'cancelled'
    );

    expect(result.recovered).toBe(true);
    expect(result.amountRecovered).toBe(35000);

    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(100000);
  });

  test('recovery ledger entry is recorded correctly', async () => {
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      20000
    );

    await PayoutRecoveryService.processPayoutStatus(
      withdrawal._id.toString(),
      'rejected'
    );

    const recoveryEntry = await PayoutLedger.findOne({
      userId: testUser._id,
      type: 'recovery',
    });

    expect(recoveryEntry).not.toBeNull();
    expect(recoveryEntry.amount).toBe(20000); // Positive = credit
    expect(recoveryEntry.withdrawalId.toString()).toBe(
      withdrawal._id.toString()
    );
  });
});

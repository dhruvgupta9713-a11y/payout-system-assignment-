const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { User, Sale, AdvancePayoutTransaction, PayoutLedger } = require('../src/models');
const { AdvancePayoutService } = require('../src/services');
const { calculateAdvance } = require('../src/utils/money');

describe('AdvancePayoutService — Idempotent Advance Payout', () => {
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
  let testSale;

  beforeEach(async () => {
    testUser = await User.create({
      name: 'Test User',
      email: 'test@example.com',
    });

    testSale = await Sale.create({
      userId: testUser._id,
      brand: 'TestBrand',
      earnings: 3000, // ₹30.00 = 3000 paise
      status: 'pending',
    });
  });

  test('should process advance payout for a pending sale (10% of earnings)', async () => {
    const result = await AdvancePayoutService.processAdvanceForSale(
      testSale._id
    );

    expect(result).not.toBeNull();
    expect(result.amount).toBe(300); // 10% of 3000 = 300 paise

    // Verify sale was updated
    const updatedSale = await Sale.findById(testSale._id);
    expect(updatedSale.advanceAmount).toBe(300);
    expect(updatedSale.advancePaidAt).not.toBeNull();

    // Verify audit trail
    const apt = await AdvancePayoutTransaction.findOne({
      saleId: testSale._id,
    });
    expect(apt).not.toBeNull();
    expect(apt.amount).toBe(300);

    // Verify ledger entry
    const ledger = await PayoutLedger.findOne({
      saleId: testSale._id,
      type: 'advance',
    });
    expect(ledger).not.toBeNull();
    expect(ledger.amount).toBe(300);

    // Verify user balance updated
    const updatedUser = await User.findById(testUser._id);
    expect(updatedUser.withdrawableBalance).toBe(300);
  });

  test('should NOT double-pay if advance payout runs twice on same sale', async () => {
    // First run — should succeed
    const first = await AdvancePayoutService.processAdvanceForSale(
      testSale._id
    );
    expect(first).not.toBeNull();
    expect(first.amount).toBe(300);

    // Second run — should return null (idempotent)
    const second = await AdvancePayoutService.processAdvanceForSale(
      testSale._id
    );
    expect(second).toBeNull();

    // Verify only ONE advance transaction exists
    const aptCount = await AdvancePayoutTransaction.countDocuments({
      saleId: testSale._id,
    });
    expect(aptCount).toBe(1);

    // Verify only ONE ledger entry
    const ledgerCount = await PayoutLedger.countDocuments({
      saleId: testSale._id,
      type: 'advance',
    });
    expect(ledgerCount).toBe(1);

    // Verify balance was only incremented once
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(300);
  });

  test('should process multiple sales in batch via runAdvancePayoutJob', async () => {
    // Create additional sales
    await Sale.create([
      {
        userId: testUser._id,
        brand: 'BrandA',
        earnings: 5000, // ₹50
        status: 'pending',
      },
      {
        userId: testUser._id,
        brand: 'BrandB',
        earnings: 10000, // ₹100
        status: 'pending',
      },
    ]);

    const result = await AdvancePayoutService.runAdvancePayoutJob();

    expect(result.processed).toBe(3); // 3 pending sales
    expect(result.skipped).toBe(0);
    expect(result.errors).toBe(0);

    // Total advance: 300 + 500 + 1000 = 1800 paise
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(1800);
  });

  test('should skip non-pending sales', async () => {
    // Change sale status to approved
    await Sale.updateOne(
      { _id: testSale._id },
      { $set: { status: 'approved', reconciledAt: new Date() } }
    );

    const result = await AdvancePayoutService.processAdvanceForSale(
      testSale._id
    );
    expect(result).toBeNull();
  });

  test('batch job running twice should be fully idempotent', async () => {
    // First run
    const first = await AdvancePayoutService.runAdvancePayoutJob();
    expect(first.processed).toBe(1);

    // Second run
    const second = await AdvancePayoutService.runAdvancePayoutJob();
    expect(second.processed).toBe(0);
    expect(second.skipped).toBe(0); // No eligible sales found

    // Balance unchanged
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(300);
  });
});

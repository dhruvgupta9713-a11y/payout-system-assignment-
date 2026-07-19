const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { User, Sale, PayoutLedger } = require('../src/models');
const { AdvancePayoutService, ReconciliationService } = require('../src/services');

describe('ReconciliationService — Final Payout Math', () => {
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
      name: 'Recon User',
      email: 'recon@example.com',
    });
  });

  test('approved sale with advance: final = earnings - advance', async () => {
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'BrandX',
      earnings: 3000, // ₹30 = 3000 paise
      status: 'pending',
    });

    // Pay advance (10% = 300 paise)
    await AdvancePayoutService.processAdvanceForSale(sale._id);

    // Reconcile as approved
    const result = await ReconciliationService.reconcile(
      sale._id.toString(),
      'approved'
    );

    expect(result.sale.status).toBe('approved');
    expect(result.sale.reconciledAt).not.toBeNull();

    // Final payout = 3000 - 300 = 2700 paise
    expect(result.ledgerEntry).not.toBeNull();
    expect(result.ledgerEntry.amount).toBe(2700);
    expect(result.ledgerEntry.type).toBe('final_adjustment');

    // User balance: advance (300) + final (2700) = 3000
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(3000);
  });

  test('rejected sale with advance: negative adjustment = -advance', async () => {
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'BrandY',
      earnings: 5000, // ₹50 = 5000 paise
      status: 'pending',
    });

    // Pay advance (10% = 500 paise)
    await AdvancePayoutService.processAdvanceForSale(sale._id);

    // Verify advance was credited
    let user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(500);

    // Reconcile as rejected
    const result = await ReconciliationService.reconcile(
      sale._id.toString(),
      'rejected'
    );

    expect(result.sale.status).toBe('rejected');

    // Adjustment = -500 (clawback the advance)
    expect(result.ledgerEntry.amount).toBe(-500);
    expect(result.ledgerEntry.type).toBe('final_adjustment');

    // User balance: 500 + (-500) = 0
    user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(0);
  });

  test('approved sale WITHOUT advance: final = full earnings', async () => {
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'BrandZ',
      earnings: 4000, // ₹40 = 4000 paise
      status: 'pending',
    });

    // No advance payout — directly reconcile
    const result = await ReconciliationService.reconcile(
      sale._id.toString(),
      'approved'
    );

    expect(result.sale.status).toBe('approved');

    // Final payout = full earnings (4000 - 0 = 4000)
    expect(result.ledgerEntry.amount).toBe(4000);

    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(4000);
  });

  test('rejected sale WITHOUT advance: no adjustment needed', async () => {
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'BrandW',
      earnings: 2000,
      status: 'pending',
    });

    // No advance, reconcile as rejected
    const result = await ReconciliationService.reconcile(
      sale._id.toString(),
      'rejected'
    );

    expect(result.sale.status).toBe('rejected');
    // No ledger entry needed (no advance to claw back)
    expect(result.ledgerEntry).toBeNull();

    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(0);
  });

  test('re-reconciliation should be rejected with 409', async () => {
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'BrandR',
      earnings: 3000,
      status: 'pending',
    });

    // First reconciliation
    await ReconciliationService.reconcile(sale._id.toString(), 'approved');

    // Second reconciliation attempt
    await expect(
      ReconciliationService.reconcile(sale._id.toString(), 'rejected')
    ).rejects.toThrow(/already reconciled/i);
  });

  test('negative balance from multiple rejected advances carries forward', async () => {
    // Create two sales
    const sale1 = await Sale.create({
      userId: testUser._id,
      brand: 'A',
      earnings: 5000,
      status: 'pending',
    });
    const sale2 = await Sale.create({
      userId: testUser._id,
      brand: 'B',
      earnings: 3000,
      status: 'pending',
    });

    // Pay advances: 500 + 300 = 800
    await AdvancePayoutService.runAdvancePayoutJob();
    let user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(800);

    // Reject both: -500 + -300 = -800, net = 0
    await ReconciliationService.reconcile(sale1._id.toString(), 'rejected');
    await ReconciliationService.reconcile(sale2._id.toString(), 'rejected');

    user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(0);

    // Verify ledger has correct entries
    const ledgerEntries = await PayoutLedger.find({ userId: testUser._id })
      .sort({ createdAt: 1 })
      .lean();

    expect(ledgerEntries).toHaveLength(4); // 2 advance + 2 adjustment
    expect(ledgerEntries[0].type).toBe('advance');
    expect(ledgerEntries[1].type).toBe('advance');
    expect(ledgerEntries[2].type).toBe('final_adjustment');
    expect(ledgerEntries[3].type).toBe('final_adjustment');
  });
});

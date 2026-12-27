/**
 * Get Profit & Loss Report
 * Period statement: invoiced revenue, job costs, gross profit, other (office) expenses and net profit,
 * plus a month-by-month breakdown.
 */
class GetProfitLossReport {
  constructor(billRepository, otherExpenseRepository) {
    this.billRepository = billRepository;
    this.otherExpenseRepository = otherExpenseRepository;
  }

  async execute(fromDate, toDate) {
    if (!fromDate) throw new Error('From date is required');
    const fromStr = String(fromDate).split('T')[0];
    const toStr = String(toDate || fromDate).split('T')[0];
    const from = new Date(fromStr);
    const to = new Date(toStr);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      throw new Error('Invalid date format. Use YYYY-MM-DD');
    }

    const pool = await this.billRepository.db();
    const sql = this.billRepository.sql;

    const monthlyResult = await pool.request()
      .input('fromDate', sql.VarChar, fromStr)
      .input('toDate', sql.VarChar, toStr)
      .query(`
        SELECT
          YEAR(b.invoiceDate) AS yr,
          MONTH(b.invoiceDate) AS mon,
          COUNT(*) AS invoiceCount,
          SUM(ISNULL(b.BillingAmount, 0)) AS revenue,
          SUM(ISNULL(b.ActualCost, 0)) AS jobCost
        FROM Bills b
        WHERE CONVERT(DATE, b.invoiceDate) BETWEEN CONVERT(DATE, @fromDate) AND CONVERT(DATE, @toDate)
        GROUP BY YEAR(b.invoiceDate), MONTH(b.invoiceDate)
      `);

    // Make sure the OtherExpenses table exists before querying it directly
    if (typeof this.otherExpenseRepository.ensureSchema === 'function') {
      await this.otherExpenseRepository.ensureSchema();
    }

    const expenseResult = await pool.request()
      .input('fromDate', sql.Date, from)
      .input('toDate', sql.Date, to)
      .query(`
        SELECT
          YEAR(expenseDate) AS yr,
          MONTH(expenseDate) AS mon,
          category,
          SUM(amount) AS totalAmount
        FROM OtherExpenses
        WHERE expenseDate BETWEEN @fromDate AND @toDate
        GROUP BY YEAR(expenseDate), MONTH(expenseDate), category
      `);

    const months = new Map();
    const monthEntry = (yr, mon) => {
      const key = `${yr}-${String(mon).padStart(2, '0')}`;
      if (!months.has(key)) {
        months.set(key, { month: key, invoiceCount: 0, revenue: 0, jobCost: 0, grossProfit: 0, expenses: 0, netProfit: 0 });
      }
      return months.get(key);
    };

    monthlyResult.recordset.forEach(r => {
      const m = monthEntry(r.yr, r.mon);
      m.invoiceCount = r.invoiceCount;
      m.revenue = parseFloat(r.revenue) || 0;
      m.jobCost = parseFloat(r.jobCost) || 0;
    });

    const categoryTotals = new Map();
    expenseResult.recordset.forEach(r => {
      const amount = parseFloat(r.totalAmount) || 0;
      const category = r.category || 'Other';
      monthEntry(r.yr, r.mon).expenses += amount;
      categoryTotals.set(category, (categoryTotals.get(category) || 0) + amount);
    });

    const monthly = [...months.values()]
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(m => ({
        ...m,
        grossProfit: m.revenue - m.jobCost,
        netProfit: m.revenue - m.jobCost - m.expenses
      }));

    const revenue = monthly.reduce((s, m) => s + m.revenue, 0);
    const jobCost = monthly.reduce((s, m) => s + m.jobCost, 0);
    const totalExpenses = monthly.reduce((s, m) => s + m.expenses, 0);
    const grossProfit = revenue - jobCost;

    return {
      fromDate: fromStr,
      toDate: toStr,
      invoiceCount: monthly.reduce((s, m) => s + m.invoiceCount, 0),
      revenue,
      jobCost,
      grossProfit,
      grossMargin: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
      expensesByCategory: [...categoryTotals.entries()]
        .map(([category, totalAmount]) => ({ category, totalAmount }))
        .sort((a, b) => b.totalAmount - a.totalAmount),
      totalExpenses,
      netProfit: grossProfit - totalExpenses,
      monthly
    };
  }
}

module.exports = GetProfitLossReport;

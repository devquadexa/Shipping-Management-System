/**
 * Get Job Petty Cash Summary Report
 * One row per invoiced job: job details, waff clerks with their petty cash, and profit.
 * Profit is taken from the bill (billing amount - actual cost), so a job appears once it is invoiced.
 */
class GetJobPettyCashSummaryReport {
  constructor(billRepository) {
    this.billRepository = billRepository;
  }

  async execute(fromDate, toDate, waffClerk = null) {
    if (!fromDate) throw new Error('From date is required');
    const fromDateStr = String(fromDate).split('T')[0];
    const toDateStr = String(toDate || fromDate).split('T')[0];

    const pool = await this.billRepository.db();
    const sql = this.billRepository.sql;

    const billResult = await pool.request()
      .input('fromDate', sql.VarChar, fromDateStr)
      .input('toDate', sql.VarChar, toDateStr)
      .query(`
        SELECT
          b.BillId,
          b.JobId,
          b.InvoiceNumber,
          b.invoiceDate,
          b.BillingAmount,
          b.ActualCost,
          b.Profit,
          c.Name AS customerName,
          j.shipmentCategory,
          j.blNumber,
          j.cusdecNumber,
          j.containerNumber,
          j.status AS jobStatus
        FROM Bills b
        LEFT JOIN Customers c ON b.CustomerId = c.customerId
        LEFT JOIN Jobs j ON b.JobId = j.jobId
        WHERE CONVERT(DATE, b.invoiceDate) BETWEEN CONVERT(DATE, @fromDate) AND CONVERT(DATE, @toDate)
        ORDER BY b.invoiceDate DESC, b.JobId ASC
      `);

    const jobIds = [...new Set(billResult.recordset.map(r => r.JobId))];
    const clerksByJob = new Map();

    if (jobIds.length > 0) {
      const request = pool.request();
      const params = jobIds.map((id, i) => {
        request.input(`job${i}`, sql.VarChar, id);
        return `@job${i}`;
      });
      const pcResult = await request.query(`
        SELECT
          pca.jobId,
          pca.assignedTo,
          u.fullName AS assignedToName,
          SUM(pca.assignedAmount) AS assignedAmount
        FROM PettyCashAssignments pca
        LEFT JOIN Users u ON pca.assignedTo = u.userId
        WHERE pca.jobId IN (${params.join(',')})
        GROUP BY pca.jobId, pca.assignedTo, u.fullName
      `);
      pcResult.recordset.forEach(row => {
        if (!clerksByJob.has(row.jobId)) clerksByJob.set(row.jobId, []);
        clerksByJob.get(row.jobId).push({
          userId: row.assignedTo,
          name: row.assignedToName || row.assignedTo,
          assignedAmount: parseFloat(row.assignedAmount) || 0
        });
      });
    }

    let rows = billResult.recordset.map(row => {
      const clerks = clerksByJob.get(row.JobId) || [];
      const billingAmount = parseFloat(row.BillingAmount) || 0;
      const actualCost = parseFloat(row.ActualCost) || 0;
      const profit = row.Profit != null ? parseFloat(row.Profit) : billingAmount - actualCost;
      return {
        billId: row.BillId,
        jobId: row.JobId,
        customerName: row.customerName || '-',
        shipmentCategory: row.shipmentCategory,
        blNumber: row.blNumber,
        cusdecNumber: row.cusdecNumber,
        containerNumber: row.containerNumber,
        jobStatus: row.jobStatus,
        invoiceNumber: row.InvoiceNumber,
        invoiceDate: row.invoiceDate,
        waffClerks: clerks,
        pettyCashAmount: clerks.reduce((s, c) => s + c.assignedAmount, 0),
        billingAmount,
        actualCost,
        profit
      };
    });

    if (waffClerk && waffClerk !== 'All') {
      rows = rows.filter(r => r.waffClerks.some(c => c.userId === waffClerk));
    }

    return rows;
  }
}

module.exports = GetJobPettyCashSummaryReport;

const ExcelJS = require('exceljs');

/**
 * Export Job Petty Cash Summary Report to Excel
 */
class ExportJobPettyCashSummaryReportExcel {
  constructor(getJobPettyCashSummaryReport) {
    this.getJobPettyCashSummaryReport = getJobPettyCashSummaryReport;
  }

  async execute(fromDate, toDate, waffClerk = null) {
    const rows = await this.getJobPettyCashSummaryReport.execute(fromDate, toDate, waffClerk);
    if (rows.length === 0) throw new Error('No invoiced jobs found for the selected criteria');

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Job Petty Cash Summary');

    sheet.mergeCells('A1:K1');
    sheet.getCell('A1').value = 'Job Petty Cash Summary Report';
    sheet.getCell('A1').font = { size: 14, bold: true };
    sheet.mergeCells('A2:K2');
    sheet.getCell('A2').value = `Period: ${String(fromDate).split('T')[0]} to ${String(toDate || fromDate).split('T')[0]}`;

    const header = sheet.addRow([
      '#', 'Job ID', 'Customer', 'Category', 'BL / CUSDEC', 'Invoice #',
      'Waff Clerks', 'Petty Cash Amount', 'Billing Amount', 'Actual Cost', 'Profit / (Loss)'
    ]);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    });

    rows.forEach((r, i) => {
      sheet.addRow([
        i + 1,
        r.jobId,
        r.customerName,
        r.shipmentCategory || '-',
        [r.blNumber, r.cusdecNumber].filter(Boolean).join(' / ') || '-',
        r.invoiceNumber || '-',
        r.waffClerks.map(c => c.name).join(', ') || '-',
        r.pettyCashAmount,
        r.billingAmount,
        r.actualCost,
        r.profit
      ]);
    });

    const total = key => rows.reduce((s, r) => s + r[key], 0);
    const totalRow = sheet.addRow([
      '', 'TOTAL', '', '', '', '', '',
      total('pettyCashAmount'), total('billingAmount'), total('actualCost'), total('profit')
    ]);
    totalRow.font = { bold: true };

    [8, 9, 10, 11].forEach(col => {
      sheet.getColumn(col).numFmt = '#,##0.00';
    });
    [6, 14, 28, 18, 24, 14, 30, 18, 16, 16, 16].forEach((w, i) => {
      sheet.getColumn(i + 1).width = w;
    });

    return workbook.xlsx.writeBuffer();
  }
}

module.exports = ExportJobPettyCashSummaryReportExcel;

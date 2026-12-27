const ExcelJS = require('exceljs');

/**
 * Export Profit & Loss Report to Excel
 */
class ExportProfitLossReportExcel {
  constructor(getProfitLossReport) {
    this.getProfitLossReport = getProfitLossReport;
  }

  async execute(fromDate, toDate) {
    const r = await this.getProfitLossReport.execute(fromDate, toDate);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Profit & Loss');
    const bold = row => { row.font = { bold: true }; return row; };

    sheet.addRow(['Profit & Loss Report']).font = { size: 14, bold: true };
    sheet.addRow([`Period: ${r.fromDate} to ${r.toDate}`]);
    sheet.addRow([]);

    bold(sheet.addRow(['Revenue (Invoiced)', r.revenue]));
    sheet.addRow(['Less: Job Costs', r.jobCost]);
    bold(sheet.addRow(['Gross Profit', r.grossProfit]));
    sheet.addRow([]);
    bold(sheet.addRow(['Operating Expenses']));
    r.expensesByCategory.forEach(e => sheet.addRow([`  ${e.category}`, e.totalAmount]));
    bold(sheet.addRow(['Total Expenses', r.totalExpenses]));
    sheet.addRow([]);
    const net = bold(sheet.addRow(['Net Profit / (Loss)', r.netProfit]));
    net.getCell(2).font = { bold: true, color: { argb: r.netProfit >= 0 ? 'FF065F46' : 'FF991B1B' } };

    sheet.addRow([]);
    const header = bold(sheet.addRow(['Month', 'Invoices', 'Revenue', 'Job Costs', 'Gross Profit', 'Expenses', 'Net Profit']));
    header.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
    });
    r.monthly.forEach(m => {
      sheet.addRow([m.month, m.invoiceCount, m.revenue, m.jobCost, m.grossProfit, m.expenses, m.netProfit]);
    });

    sheet.getColumn(1).width = 28;
    for (let c = 2; c <= 7; c++) sheet.getColumn(c).width = 16;
    sheet.eachRow(row => row.eachCell(cell => {
      if (typeof cell.value === 'number' && cell.col !== 1) cell.numFmt = '#,##0.00';
    }));

    return workbook.xlsx.writeBuffer();
  }
}

module.exports = ExportProfitLossReportExcel;

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import '../styles/PettyCashReport.css'; // Reuse the same report styles

const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const today = getLocalDateString();
const monthStart = getLocalDateString(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

const formatCurrency = (v) =>
  `LKR ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0)}`;

// Losses are shown in brackets
const formatSigned = (v) => (v < 0 ? `(${formatCurrency(Math.abs(v))})` : formatCurrency(v));

const formatMonth = (key) => {
  const [y, m] = key.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

function ProfitLossReport() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');

  const hasAccess = user && ['Admin', 'Super Admin', 'Manager'].includes(user.role);

  const fetchReportData = async () => {
    if (!fromDate || !toDate) {
      setMessage('Please select both From Date and To Date');
      setMessageType('error');
      return;
    }
    if (fromDate > toDate) {
      setMessage('From Date must be on or before To Date');
      setMessageType('error');
      return;
    }
    try {
      setLoading(true);
      setMessage('');
      const res = await apiClient.get(`/billing/report/profit-loss?fromDate=${fromDate}&toDate=${toDate}`);
      setReport(res.data);
    } catch (err) {
      console.error('Error fetching profit & loss report:', err);
      setMessage('Error loading report data');
      setMessageType('error');
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setMessage('Generating Excel...');
      setMessageType('info');
      const res = await apiClient.get(
        `/billing/report/profit-loss/export/excel?fromDate=${fromDate}&toDate=${toDate}`,
        { responseType: 'blob' }
      );
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `Profit_Loss_Report_${fromDate}_to_${toDate}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      setMessage('Excel downloaded successfully');
      setMessageType('success');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('Error generating Excel');
      setMessageType('error');
    }
  };

  if (!hasAccess) {
    return (
      <div className="pcr-access-denied">
        <div className="pcr-access-denied-content">
          <h2>Access Denied</h2>
          <p>Only Super Admin, Admin, and Manager users can access this report.</p>
        </div>
      </div>
    );
  }

  const netClass = report && report.netProfit < 0 ? 'pcr-overdue' : 'pcr-settled';

  return (
    <div className="pcr-container">
      <div className="pcr-breadcrumb">
        <button className="pcr-breadcrumb-back" onClick={() => navigate('/reports')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          Reports
        </button>
        <span className="pcr-breadcrumb-sep">›</span>
        <span className="pcr-breadcrumb-current">Profit &amp; Loss Report</span>
      </div>

      <div className="pcr-header">
        <div className="pcr-header-content">
          <h1 className="pcr-title">Profit &amp; Loss Report</h1>
          <p className="pcr-subtitle">Invoiced revenue, job costs and office expenses for a selected period</p>
        </div>
      </div>

      <div className="pcr-filter-panel">
        <div className="pcr-filter-row">
          <div className="pcr-filter-main">
            <div className="pcr-filter-field">
              <label htmlFor="pl-from" className="pcr-filter-label">From Date</label>
              <input id="pl-from" type="date" value={fromDate} max={toDate}
                onChange={e => setFromDate(e.target.value)} className="pcr-date-input" />
            </div>
            <div className="pcr-filter-sep">—</div>
            <div className="pcr-filter-field">
              <label htmlFor="pl-to" className="pcr-filter-label">To Date</label>
              <input id="pl-to" type="date" value={toDate} min={fromDate}
                onChange={e => setToDate(e.target.value)} className="pcr-date-input" />
            </div>
            <button className="pcr-generate-btn" onClick={fetchReportData} disabled={loading}>
              {loading ? (<><div className="pcr-btn-spinner"></div>Generating...</>) : 'Generate Report'}
            </button>
          </div>
          <div className="pcr-export-buttons">
            <button className="pcr-btn pcr-btn-excel" onClick={exportToExcel} disabled={!report}>
              Export to Excel
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className={`pcr-alert pcr-alert-${messageType}`}>
          <span className="pcr-alert-icon">
            {messageType === 'success' && '✓'}
            {messageType === 'error' && '✕'}
            {messageType === 'info' && 'ℹ'}
          </span>
          {message}
        </div>
      )}

      {report && !loading && (
        <>
          <div className="pcr-summary-grid">
            <div className="pcr-card pcr-card-blue">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Revenue</div>
                <div className="pcr-card-value">{formatCurrency(report.revenue)}</div>
                <div className="pcr-card-sub">{report.invoiceCount} invoices</div>
              </div>
            </div>
            <div className="pcr-card pcr-card-amber">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Job Costs</div>
                <div className="pcr-card-value">{formatCurrency(report.jobCost)}</div>
              </div>
            </div>
            <div className="pcr-card pcr-card-purple">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Gross Profit</div>
                <div className="pcr-card-value">{formatSigned(report.grossProfit)}</div>
                <div className="pcr-card-sub">{report.grossMargin.toFixed(1)}% margin</div>
              </div>
            </div>
            <div className={`pcr-card ${report.netProfit >= 0 ? 'pcr-card-green' : 'pcr-card-red'}`}>
              <div className="pcr-card-content">
                <div className="pcr-card-label">Net Profit / (Loss)</div>
                <div className="pcr-card-value">{formatSigned(report.netProfit)}</div>
                <div className="pcr-card-sub">After {formatCurrency(report.totalExpenses)} expenses</div>
              </div>
            </div>
          </div>

          <div className="pcr-table-card" style={{ marginBottom: '1.5rem' }}>
            <div className="pcr-table-wrap">
              <table className="pcr-table">
                <thead>
                  <tr>
                    <th>Profit &amp; Loss Statement</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Revenue (Invoiced)</strong></td>
                    <td className="pcr-amount"><strong>{formatCurrency(report.revenue)}</strong></td>
                  </tr>
                  <tr>
                    <td>Less: Job Costs</td>
                    <td className="pcr-amount">{formatCurrency(report.jobCost)}</td>
                  </tr>
                  <tr>
                    <td><strong>Gross Profit</strong></td>
                    <td className="pcr-amount"><strong>{formatSigned(report.grossProfit)}</strong></td>
                  </tr>
                  {report.expensesByCategory.map(e => (
                    <tr key={e.category}>
                      <td>&nbsp;&nbsp;&nbsp;Less: {e.category}</td>
                      <td className="pcr-amount">{formatCurrency(e.totalAmount)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td><strong>Total Office Expenses</strong></td>
                    <td className="pcr-amount"><strong>{formatCurrency(report.totalExpenses)}</strong></td>
                  </tr>
                  <tr>
                    <td><strong>Net Profit / (Loss)</strong></td>
                    <td className={`pcr-amount ${netClass}`}><strong>{formatSigned(report.netProfit)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {report.monthly.length > 0 && (
            <div className="pcr-table-card">
              <div className="pcr-table-wrap">
                <table className="pcr-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Invoices</th>
                      <th>Revenue</th>
                      <th>Job Costs</th>
                      <th>Gross Profit</th>
                      <th>Expenses</th>
                      <th>Net Profit / (Loss)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.monthly.map(m => (
                      <tr key={m.month}>
                        <td>{formatMonth(m.month)}</td>
                        <td>{m.invoiceCount}</td>
                        <td className="pcr-amount">{formatCurrency(m.revenue)}</td>
                        <td className="pcr-amount">{formatCurrency(m.jobCost)}</td>
                        <td className="pcr-amount">{formatSigned(m.grossProfit)}</td>
                        <td className="pcr-amount">{formatCurrency(m.expenses)}</td>
                        <td className={`pcr-amount ${m.netProfit < 0 ? 'pcr-overdue' : 'pcr-settled'}`}>
                          {formatSigned(m.netProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {!report && !loading && (
        <div className="pcr-initial-state">
          <p>Select a date range and click <strong>Generate Report</strong> to view profit &amp; loss.</p>
        </div>
      )}
    </div>
  );
}

export default ProfitLossReport;

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authService } from '../api/services/authService';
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

const formatDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : '-');

function JobPettyCashSummaryReport() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(today);
  const [waffClerkFilter, setWaffClerkFilter] = useState('All');
  const [waffClerks, setWaffClerks] = useState([]);
  const [rows, setRows] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 20;

  const hasAccess = user && ['Admin', 'Super Admin', 'Manager'].includes(user.role);

  useEffect(() => {
    authService.getUsers()
      .then(data => setWaffClerks(data.filter(u => u.role === 'Waff Clerk' || u.role === 'Manager')))
      .catch(err => console.error('Error fetching clerks:', err));
  }, []);

  const buildQuery = () => {
    let q = `fromDate=${fromDate}&toDate=${toDate}`;
    if (waffClerkFilter !== 'All') q += `&waffClerk=${encodeURIComponent(waffClerkFilter)}`;
    return q;
  };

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
      setCurrentPage(1);
      const res = await apiClient.get(`/billing/report/job-petty-cash-summary?${buildQuery()}`);
      setRows(Array.isArray(res.data) ? res.data : []);
      setHasSearched(true);
    } catch (err) {
      console.error('Error fetching job petty cash summary report:', err);
      setMessage('Error loading report data');
      setMessageType('error');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setMessage('Generating Excel...');
      setMessageType('info');
      const res = await apiClient.get(`/billing/report/job-petty-cash-summary/export/excel?${buildQuery()}`, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `Job_Petty_Cash_Summary_Report_${fromDate}_to_${toDate}.xlsx`);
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

  const summary = useMemo(() => {
    const sum = key => rows.reduce((s, r) => s + (parseFloat(r[key]) || 0), 0);
    return {
      jobCount: rows.length,
      billingAmount: sum('billingAmount'),
      pettyCashAmount: sum('pettyCashAmount'),
      profit: sum('profit')
    };
  }, [rows]);

  const totalPages = Math.ceil(rows.length / recordsPerPage);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * recordsPerPage;
    return rows.slice(start, start + recordsPerPage);
  }, [rows, currentPage]);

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
        <span className="pcr-breadcrumb-current">Job Petty Cash Summary Report</span>
      </div>

      <div className="pcr-header">
        <div className="pcr-header-content">
          <h1 className="pcr-title">Job Petty Cash Summary Report</h1>
          <p className="pcr-subtitle">Invoiced jobs with their waff clerks, petty cash amount and profit for a selected date range</p>
        </div>
      </div>

      <div className="pcr-filter-panel">
        <div className="pcr-filter-row">
          <div className="pcr-filter-main">
            <div className="pcr-filter-field">
              <label htmlFor="jp-from" className="pcr-filter-label">From Date</label>
              <input id="jp-from" type="date" value={fromDate} max={toDate}
                onChange={e => setFromDate(e.target.value)} className="pcr-date-input" />
            </div>
            <div className="pcr-filter-sep">—</div>
            <div className="pcr-filter-field">
              <label htmlFor="jp-to" className="pcr-filter-label">To Date</label>
              <input id="jp-to" type="date" value={toDate} min={fromDate}
                onChange={e => setToDate(e.target.value)} className="pcr-date-input" />
            </div>
            <div className="pcr-filter-field">
              <label htmlFor="jp-clerk" className="pcr-filter-label">Waff Clerk</label>
              <select id="jp-clerk" value={waffClerkFilter}
                onChange={e => setWaffClerkFilter(e.target.value)} className="pcr-date-input">
                <option value="All">All Waff Clerks</option>
                {waffClerks.map(c => (
                  <option key={c.userId} value={c.userId}>{c.fullName || c.username || c.userId}</option>
                ))}
              </select>
            </div>
            <button className="pcr-generate-btn" onClick={fetchReportData} disabled={loading}>
              {loading ? (<><div className="pcr-btn-spinner"></div>Generating...</>) : 'Generate Report'}
            </button>
          </div>
          <div className="pcr-export-buttons">
            <button className="pcr-btn pcr-btn-excel" onClick={exportToExcel}
              disabled={!hasSearched || rows.length === 0}>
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

      {hasSearched && !loading && (
        <>
          <div className="pcr-summary-grid">
            <div className="pcr-card pcr-card-blue">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Invoiced Jobs</div>
                <div className="pcr-card-value">{summary.jobCount}</div>
              </div>
            </div>
            <div className="pcr-card pcr-card-purple">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Total Billing</div>
                <div className="pcr-card-value">{formatCurrency(summary.billingAmount)}</div>
              </div>
            </div>
            <div className="pcr-card pcr-card-amber">
              <div className="pcr-card-content">
                <div className="pcr-card-label">Petty Cash Assigned</div>
                <div className="pcr-card-value">{formatCurrency(summary.pettyCashAmount)}</div>
              </div>
            </div>
            <div className={`pcr-card ${summary.profit >= 0 ? 'pcr-card-green' : 'pcr-card-red'}`}>
              <div className="pcr-card-content">
                <div className="pcr-card-label">Total Profit / (Loss)</div>
                <div className="pcr-card-value">{formatCurrency(summary.profit)}</div>
              </div>
            </div>
          </div>

          <div className="pcr-table-card">
            {rows.length === 0 ? (
              <div className="pcr-empty">
                <p>No invoiced jobs found for the selected criteria</p>
              </div>
            ) : (
              <>
                <div className="pcr-table-wrap">
                  <table className="pcr-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Job ID</th>
                        <th>Customer</th>
                        <th>Category</th>
                        <th>BL / CUSDEC</th>
                        <th>Invoice</th>
                        <th>Waff Clerks</th>
                        <th>Petty Cash</th>
                        <th>Billing Amount</th>
                        <th>Actual Cost</th>
                        <th>Profit / (Loss)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedData.map((r, index) => (
                        <tr key={r.billId}>
                          <td>{(currentPage - 1) * recordsPerPage + index + 1}</td>
                          <td><span className="pcr-job-id">{r.jobId}</span></td>
                          <td>{r.customerName}</td>
                          <td>{r.shipmentCategory || '-'}</td>
                          <td>{[r.blNumber, r.cusdecNumber].filter(Boolean).join(' / ') || '-'}</td>
                          <td>
                            {r.invoiceNumber || '-'}
                            <div className="pcr-card-sub">{formatDate(r.invoiceDate)}</div>
                          </td>
                          <td>
                            {r.waffClerks.length === 0 ? '-' : r.waffClerks.map(c => (
                              <div key={c.userId}>{c.name}</div>
                            ))}
                          </td>
                          <td className="pcr-amount">{formatCurrency(r.pettyCashAmount)}</td>
                          <td className="pcr-amount">{formatCurrency(r.billingAmount)}</td>
                          <td className="pcr-amount">{formatCurrency(r.actualCost)}</td>
                          <td className={`pcr-amount ${r.profit >= 0 ? 'pcr-settled' : 'pcr-overdue'}`}>
                            {r.profit < 0 ? `(${formatCurrency(Math.abs(r.profit))})` : formatCurrency(r.profit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="pcr-pagination">
                    <button className="pcr-pagination-btn"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}>← Previous</button>
                    <span className="pcr-pagination-info">
                      Page {currentPage} of {totalPages} &nbsp;·&nbsp; {rows.length} records
                    </span>
                    <button className="pcr-pagination-btn"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}>Next →</button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {!hasSearched && !loading && (
        <div className="pcr-initial-state">
          <p>Select a date range and click <strong>Generate Report</strong> to view job petty cash summary.</p>
        </div>
      )}
    </div>
  );
}

export default JobPettyCashSummaryReport;

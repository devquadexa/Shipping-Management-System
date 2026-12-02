import React, { useState, useEffect } from 'react';
import apiClient from '../api/client';

const formatCurrency = (amount) =>
  parseFloat(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const formatDate = (value) => {
  if (!value) return '-';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '-' : parsed.toLocaleDateString();
};

const statusClass = (status) =>
  `pc-status-${(status || 'Assigned').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

function JobPettyCash({ jobId }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await apiClient.get(`/petty-cash-assignments/job/${jobId}/all`);
        if (!cancelled) setAssignments(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        if (!cancelled) setError('Failed to load petty cash assignments');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [jobId]);

  const totalAssigned = assignments.reduce((sum, a) => sum + parseFloat(a.assignedAmount || 0), 0);

  return (
    <div className="job-petty-cash">
      <h4 className="section-title">Assigned Petty Cash</h4>
      {loading ? (
        <p className="job-petty-cash-empty">Loading...</p>
      ) : error ? (
        <p className="job-petty-cash-empty">{error}</p>
      ) : assignments.length === 0 ? (
        <p className="job-petty-cash-empty">No petty cash assigned to this job</p>
      ) : (
        <div className="job-petty-cash-table-wrapper">
          <table className="job-petty-cash-table">
            <thead>
              <tr>
                <th>Assigned To</th>
                <th>Assigned Date</th>
                <th>Assigned Amount</th>
                <th>Settled Date</th>
                <th>Actual Spent</th>
                <th>Balance</th>
                <th>Over Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(a => {
                const settled = a.settlementDate != null;
                return (
                  <tr key={a.assignmentId}>
                    <td>{a.assignedToName || a.assignedTo}</td>
                    <td>{formatDate(a.assignedDate)}</td>
                    <td>{formatCurrency(a.assignedAmount)}</td>
                    <td>{formatDate(a.settlementDate)}</td>
                    <td>{settled ? formatCurrency(a.actualSpent) : '-'}</td>
                    <td>{settled && a.balanceAmount > 0 ? formatCurrency(a.balanceAmount) : '-'}</td>
                    <td>{settled && a.overAmount > 0 ? formatCurrency(a.overAmount) : '-'}</td>
                    <td>
                      <span className={`pc-status-badge ${statusClass(a.status)}`}>
                        {a.status || 'Assigned'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Total Assigned</td>
                <td colSpan={6}>{formatCurrency(totalAssigned)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

export default JobPettyCash;

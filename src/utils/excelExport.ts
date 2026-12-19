import ExcelJS from 'exceljs';
import type {
  DepartmentName,
  Ticket,
  TicketStatus,
} from '../../shared/types';

function safeCell(val: string | number | undefined): string | number {
  if (typeof val === 'number') return val;
  const s = String(val ?? '');
  if (/^[=+\-@]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

const RAW_HEADERS = [
  '#',
  'Complaint ID',
  'User type (Student/Member)',
  'Registration number',
  'Department',
  'Category',
  'Sub-query',
  'Date raised',
  'Status',
  'Date closed',
  'Level',
  'Reopen count',
  'Remarks used',
];

function ticketToRow(ticket: Ticket, index: number): Array<string | number> {
  const openClosed = ticket.status === 'Resolved' ? 'Closed' : 'Open';
  return [
    index + 1,
    safeCell(ticket.id),
    safeCell(ticket.userRole),
    safeCell(ticket.regNumber || '—'),
    safeCell(ticket.department),
    safeCell(ticket.category),
    safeCell(ticket.subQuery),
    safeCell(ticket.createdAtDate),
    safeCell(`${openClosed} (${ticket.status})`),
    safeCell(ticket.closedAtDate || '—'),
    `L${ticket.level}`,
    ticket.reopenCount,
    ticket.totalRemarksUsed,
  ];
}

function triggerDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadMonthWiseExcel(params: {
  tickets: Ticket[];
  statuses: TicketStatus[];
  departments: DepartmentName[];
  includePivotSheet: boolean;
  filename: string;
}): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CA Student Sahayak';
  workbook.created = new Date();

  if (params.includePivotSheet) {
    const pivotSheet = workbook.addWorksheet('Pivot - Status by Dept');
    const pivotHeader = ['Status', ...params.departments, 'Total'];
    const headerRow = pivotSheet.addRow(pivotHeader);
    headerRow.font = { bold: true };

    for (const status of params.statuses) {
      const counts = params.departments.map(
        (dept) =>
          params.tickets.filter(
            (t) => t.status === status && t.department === dept
          ).length
      );
      const total = counts.reduce((a, b) => a + b, 0);
      pivotSheet.addRow([status, ...counts, total]);
    }

    const totalRowCounts = params.departments.map(
      (dept) => params.tickets.filter((t) => t.department === dept).length
    );
    const grandTotal = totalRowCounts.reduce((a, b) => a + b, 0);
    const totalRow = pivotSheet.addRow(['Total', ...totalRowCounts, grandTotal]);
    totalRow.font = { bold: true };
    pivotSheet.columns.forEach((col) => {
      col.width = 24;
    });
  }

  const rawSheet = workbook.addWorksheet('Raw Grievance Log');
  const rawHeaderRow = rawSheet.addRow(RAW_HEADERS);
  rawHeaderRow.font = { bold: true };

  params.tickets.forEach((t, idx) => {
    rawSheet.addRow(ticketToRow(t, idx));
  });

  rawSheet.columns.forEach((col, i) => {
    col.width = i === 0 ? 8 : i === 6 ? 38 : 22;
  });

  const buf = await workbook.xlsx.writeBuffer();
  triggerDownload(buf as ArrayBuffer, params.filename);
}

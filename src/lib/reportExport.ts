import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnalysisRecord, AuditRunRecord, RiskFindingRecord } from '../types/compliance';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadAuditCsv(
  audit: AuditRunRecord,
  analyses: AnalysisRecord[],
  risks: RiskFindingRecord[]
): void {
  const riskByAnalysis = new Map(risks.map((r) => [r.analysisId, r]));
  const headers = [
    'Project',
    'Audit Date',
    'Requirement Code',
    'Requirement Title',
    'Category',
    'Compliance Status',
    'Confidence Score',
    'Human Review Required',
    'Primary Evidence Quote',
    'Source Document',
    'Page Number',
    'AI Reasoning',
    'Missing Evidence',
    'Risk Severity',
    'Risk Type',
    'Recommended Next Steps',
  ];

  const rows = analyses.map((a) => {
    const primaryEv = a.evidence[0];
    const risk = riskByAnalysis.get(a.id);
    return [
      audit.projectName,
      new Date(audit.createdAt).toISOString().slice(0, 10),
      a.requirementCode,
      a.requirementTitle,
      a.requirementCategory,
      a.status,
      a.confidenceScore,
      a.humanReviewRequired ? 'Yes' : 'No',
      primaryEv ? primaryEv.quotation : 'None retrieved',
      primaryEv ? primaryEv.documentName : 'N/A',
      primaryEv?.pageNumber ?? 'N/A',
      a.reasoning,
      a.missingEvidence,
      risk?.severity ?? 'None',
      risk?.findingType ?? 'None',
      a.nextSteps,
    ].map(escapeCsvCell);
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `VeriTrace_Audit_${audit.projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date(audit.createdAt).toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadAuditPdf(
  audit: AuditRunRecord,
  analyses: AnalysisRecord[],
  risks: RiskFindingRecord[],
  documentNames: string[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(11, 18, 33);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('VeriTrace AI', 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Grounded Software Spec-to-Compliance Audit Report', 14, 23);
  doc.setTextColor(96, 165, 250);
  doc.text('"Every compliance claim must have proof."', 14, 30);

  // Meta block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(audit.projectName, 14, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Audit Date: ${new Date(audit.createdAt).toLocaleString()}`, 14, 54);
  doc.text(
    `Documents Analyzed: ${audit.documentCount} | Requirements Analyzed: ${audit.requirementCount} | Coverage Index: ${audit.coveragePct}%`,
    14,
    59
  );
  if (documentNames.length > 0) {
    const docListText = doc.splitTextToSize(`Source Files: ${documentNames.join(', ')}`, pageW - 28);
    doc.text(docListText, 14, 65);
  }

  // Summary KPIs row
  const startY = 76;
  const boxW = (pageW - 28 - 9) / 4;
  const summaryItems = [
    { label: 'SUPPORTED', value: String(audit.supportedCount), color: [5, 150, 105] },
    { label: 'PARTIAL', value: String(audit.partialCount), color: [217, 119, 6] },
    { label: 'UNSUPPORTED', value: String(audit.unsupportedCount), color: [220, 38, 38] },
    { label: 'INSUFFICIENT', value: String(audit.insufficientCount), color: [71, 85, 105] },
  ];

  summaryItems.forEach((item, idx) => {
    const x = 14 + idx * (boxW + 3);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, startY, boxW, 17, 1.5, 1.5, 'FD');
    doc.setTextColor(item.color[0], item.color[1], item.color[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(item.value, x + 4, startY + 9);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x + 4, startY + 14);
  });

  // Requirement-wise Decisions Table
  autoTable(doc, {
    startY: startY + 24,
    head: [['Code', 'Requirement', 'Status', 'Evidence Source', 'Confidence']],
    body: analyses.map((a) => {
      const ev = a.evidence[0];
      const source = ev
        ? `${ev.documentName}${ev.pageNumber ? ` (p. ${ev.pageNumber})` : ''}`
        : 'No evidence cited';
      return [
        a.requirementCode,
        a.requirementTitle,
        a.status,
        source,
        `${Math.round(a.confidenceScore * 100)}% (${a.confidenceLabel})`,
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Detailed Evidence & Reasoning Breakdown
  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  let y = afterTableY + 10;

  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Detailed Evidence Traceability', 14, y);
  y += 6;

  for (const a of analyses) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${a.requirementCode} — ${a.requirementTitle} [${a.status}]`, 14, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const reasonLines = doc.splitTextToSize(`Reasoning: ${a.reasoning}`, pageW - 28);
    doc.text(reasonLines, 14, y);
    y += reasonLines.length * 3.8 + 1.5;

    if (a.evidence.length > 0) {
      const ev = a.evidence[0];
      const quoteLines = doc.splitTextToSize(
        `Evidence (${ev.documentName}${ev.pageNumber ? `, p.${ev.pageNumber}` : ''}, ${ev.classification}): "${ev.quotation}"`,
        pageW - 32
      );
      doc.setTextColor(30, 58, 138);
      doc.text(quoteLines, 18, y);
      y += quoteLines.length * 3.6 + 1.5;
    }

    if (a.missingEvidence && a.missingEvidence !== 'None identified.') {
      doc.setTextColor(146, 64, 14);
      const missLines = doc.splitTextToSize(`Missing Evidence: ${a.missingEvidence}`, pageW - 28);
      doc.text(missLines, 14, y);
      y += missLines.length * 3.6 + 1.5;
    }

    if (a.nextSteps) {
      doc.setTextColor(71, 85, 105);
      const nextLines = doc.splitTextToSize(`Recommended Action: ${a.nextSteps}`, pageW - 28);
      doc.text(nextLines, 14, y);
      y += nextLines.length * 3.6 + 4;
    } else {
      y += 3;
    }
  }

  // Risk Findings Summary
  if (risks.length > 0) {
    if (y > 220) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Risk Findings', 14, y);
    autoTable(doc, {
      startY: y + 4,
      head: [['Req', 'Severity', 'Type', 'Title', 'Suggested Action']],
      body: risks.map((r) => [r.requirementCode, r.severity, r.findingType, r.title, r.suggestedAction]),
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 },
    });
  }

  // Disclaimer footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Decision-support assessment only, not formal compliance certification. Review important findings with a qualified human auditor.',
      14,
      290
    );
    doc.text(`Page ${i} of ${pageCount}`, pageW - 28, 290);
  }

  doc.save(
    `VeriTrace_Audit_${audit.projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date(audit.createdAt).toISOString().slice(0, 10)}.pdf`
  );
}

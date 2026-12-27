import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { SavedReport } from '../types';

function riskRgb(level: string): [number, number, number] {
  if (level === 'Low') return [13, 173, 131];
  if (level === 'Moderate') return [202, 138, 4];
  if (level === 'High') return [234, 88, 12];
  return [220, 38, 38];
}

function applyPdfFooters(doc: jsPDF, margin: number): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'HYDROINTEL — Environmental Intelligence Platform  |  Created & Developed by ZAYED ZUBAIR',
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

export function downloadFloodReportPdf(report: SavedReport): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const p = report.prediction;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;

  // Header band
  doc.setFillColor(16, 24, 39);
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Minimal HYDROINTEL navy/blue/cyan emblem (data bars + water wave)
  doc.setFillColor(11, 34, 64);
  doc.setDrawColor(34, 211, 238);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, 9, 12, 12, 2.5, 2.5, 'FD');
  doc.setFillColor(14, 165, 233);
  doc.rect(margin + 2.6, 13.5, 1.3, 2.2, 'F');
  doc.setFillColor(56, 189, 248);
  doc.rect(margin + 5.2, 12.1, 1.3, 3.6, 'F');
  doc.setFillColor(34, 211, 238);
  doc.rect(margin + 7.8, 11.1, 1.3, 4.6, 'F');
  doc.setDrawColor(34, 211, 238);
  doc.setLineWidth(0.8);
  doc.line(margin + 1.8, 17.6, margin + 4.3, 16.3);
  doc.line(margin + 4.3, 16.3, margin + 7.1, 18.2);
  doc.line(margin + 7.1, 18.2, margin + 10.2, 16.3);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('HYDROINTEL', margin + 16, 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(180, 200, 224);
  doc.text('Environmental Intelligence Platform — Flood Risk Assessment', margin + 16, 21.5);

  doc.setFontSize(8.5);
  doc.text(`Generated: ${new Date(report.createdAt).toLocaleString()}`, pageWidth - margin, 15, {
    align: 'right',
  });
  doc.text(`Location: ${p.input.location}`, pageWidth - margin, 21, { align: 'right' });

  let y = 44;

  // Report title & summary strip
  doc.setTextColor(23, 32, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(report.title, margin, y);
  y += 8;

  const [r, g, b] = riskRgb(p.riskCategory);
  doc.setFillColor(245, 248, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 22, 2, 2, 'F');
  doc.setDrawColor(215, 224, 236);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 22, 2, 2, 'S');

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text('RISK CLASSIFICATION', margin + 6, y + 7);
  doc.text('DEMONSTRATION SCORE', margin + 65, y + 7);
  doc.text('MODEL ENGINE', margin + 120, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(r, g, b);
  doc.text(`${p.riskCategory} Risk`, margin + 6, y + 15.5);

  doc.setTextColor(23, 32, 51);
  doc.text(`${p.riskScore} / 100`, margin + 65, y + 15.5);

  doc.setFontSize(9.5);
  doc.text(p.modelDisplayName, margin + 120, y + 15);
  y += 30;

  // Environmental Input Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text('1. Environmental Input Parameters', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Parameter', 'Entered Value', 'Normalized Input', 'Source']],
    body: [
      ['Location', p.input.location, 'KP Focus District', 'User-Entered'],
      ['Rainfall', `${p.input.rainfallMm} mm`, `${p.preprocessingSummary[0]?.scaled ?? ''}`, 'User-Entered'],
      ['River Water Level', `${p.input.riverWaterLevelM.toFixed(1)} m`, `${p.preprocessingSummary[1]?.scaled ?? ''}`, 'User-Entered'],
      ['Soil Moisture', `${p.input.soilMoisturePct}%`, `${p.preprocessingSummary[2]?.scaled ?? ''}`, 'User-Entered'],
      ['Atmospheric Humidity', `${p.input.humidityPct}%`, `${p.preprocessingSummary[3]?.scaled ?? ''}`, 'User-Entered'],
      ['Temperature', `${p.input.temperatureC} °C`, `${p.preprocessingSummary[4]?.scaled ?? ''}`, 'User-Entered'],
      ['Previous Flood Occurrence', p.input.previousFloodOccurrence ? 'Yes' : 'No', `${p.preprocessingSummary[5]?.scaled ?? ''}`, 'User-Entered'],
      ['Drainage Condition', p.input.drainageCondition, `${p.preprocessingSummary[6]?.scaled ?? ''}`, 'User-Entered'],
    ],
    headStyles: { fillColor: [22, 119, 200], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Contributing Factors Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text('2. Contributing Factors Breakdown', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Factor', 'Value', 'Relative Impact', 'Assessment']],
    body: p.contributingFactors.map((f) => [
      f.factor,
      f.rawValue,
      `${f.impactScore > 0 ? '+' : ''}${f.impactScore} (${f.direction})`,
      f.detail,
    ]),
    headStyles: { fillColor: [16, 24, 39], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: { 3: { cellWidth: 74 } },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  if (y > pageHeight - 60) {
    doc.addPage();
    y = 20;
  }

  // Prediction Explanation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text('3. Prediction Explanation', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const expLines = doc.splitTextToSize(p.explanation, pageWidth - margin * 2);
  doc.text(expLines, margin, y);
  y += expLines.length * 4.5 + 6;

  // Preparedness Recommendations
  if (y > pageHeight - 55) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text('4. Preparedness Recommendations', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Phase', 'Recommended Action']],
    body: p.recommendations.map((rec) => [rec.phase, rec.action]),
    headStyles: { fillColor: [13, 173, 131], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 26, fontStyle: 'bold' } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Optional AI Preparedness Guidance
  if (report.aiRecommendations && report.aiRecommendations.trim()) {
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 32, 51);
    doc.text('5. AI-Generated Guidance (Gemini Assistant)', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const cleaned = report.aiRecommendations.replace(/[#*_`]/g, '');
    const aiLines = doc.splitTextToSize(cleaned, pageWidth - margin * 2);
    for (const line of aiLines) {
      if (y > pageHeight - 24) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, margin, y);
      y += 4;
    }
    y += 5;
  }

  // Disclaimer & Data Source Notice
  if (y > pageHeight - 36) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(254, 249, 195);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 24, 2, 2, 'F');
  doc.setDrawColor(234, 179, 8);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 24, 2, 2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(133, 77, 14);
  doc.text('LIMITATIONS & DATA SOURCE DISCLAIMER', margin + 4, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.7);
  const discLines = doc.splitTextToSize(
    `HYDROINTEL is an environmental intelligence decision-support prototype, NOT an officially certified flood forecasting or emergency warning system. ${p.datasetNotice} Always rely on official warnings from NDMA Pakistan, PDMA Khyber Pakhtunkhwa, Pakistan Meteorological Department (PMD), and Rescue 1122.`,
    pageWidth - margin * 2 - 8
  );
  doc.text(discLines, margin + 4, y + 11.5);

  applyPdfFooters(doc, margin);
  const safeFile = report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
  doc.save(`hydrointel-${safeFile || 'report'}.pdf`);
}

export function downloadPreparednessGuidePdf(params: {
  checklist: { id: string; category: string; label: string }[];
  completedIds: string[];
  verifiedContacts: { service: string; number: string; coverage: string }[];
  personalContacts: { name: string; relation: string; phone: string }[];
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;

  // Header
  doc.setFillColor(12, 24, 44);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('HYDROINTEL — Preparedness Guide & Checklist', margin, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(186, 210, 236);
  doc.text(`Prepared: ${new Date().toLocaleDateString()}  |  Printable Family Reference`, margin, 23);

  let y = 42;
  const doneCount = params.completedIds.length;
  const totalCount = params.checklist.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  doc.setTextColor(23, 32, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`1. Flood Preparedness Checklist (${doneCount}/${totalCount} Complete · ${pct}%)`, margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Status', 'Category', 'Preparedness Item']],
    body: params.checklist.map((item) => [
      params.completedIds.includes(item.id) ? '[ X ] Done' : '[   ] To Do',
      item.category,
      item.label,
    ]),
    headStyles: { fillColor: [22, 119, 200], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 26 }, 1: { cellWidth: 34 } },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  if (y > pageHeight - 60) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Verified Official Emergency Numbers (Pakistan / KP)', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Service', 'Helpline', 'Coverage']],
    body: params.verifiedContacts.map((c) => [c.service, c.number, c.coverage]),
    headStyles: { fillColor: [13, 173, 131], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 1: { cellWidth: 42, fontStyle: 'bold' } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  if (params.personalContacts.length > 0) {
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('3. Personal Emergency Contacts', margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Name', 'Relation', 'Phone Number']],
      body: params.personalContacts.map((c) => [c.name, c.relation, c.phone]),
      headStyles: { fillColor: [16, 24, 39], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  if (y > pageHeight - 32) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(245, 248, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 18, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 18, 2, 2, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  const note = doc.splitTextToSize(
    'Note: Always verify active flood warnings through official authorities: PDMA Khyber Pakhtunkhwa (1700, pdma.gov.pk), NDMA Pakistan (051-111-157-157, ndma.gov.pk), and Rescue 1122.',
    pageWidth - margin * 2 - 8
  );
  doc.text(note, margin + 4, y + 7);

  applyPdfFooters(doc, margin);
  doc.save('hydrointel-preparedness-guide.pdf');
}


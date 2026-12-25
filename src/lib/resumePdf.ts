/**
 * Draws a clean single-column A4 resume with jsPDF. Text stays real text, so
 * the PDF can be searched and copied, and long resumes flow onto extra pages.
 */

import type { jsPDF } from "jspdf";
import { parseSkills, resumeContactLine, type ResumeData } from "./document-tools";

type Rgb = [number, number, number];

const INK: Rgb = [17, 24, 39];
const SLATE: Rgb = [51, 65, 85];
const MUTED: Rgb = [100, 116, 139];
const LINE: Rgb = [203, 213, 225];

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[•\-*]\s*)+/, "").trim();
}

export async function buildResumePdf(resume: ResumeData): Promise<Blob> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({ unit: "pt", format: "a4", compress: true });
  const name = resume.name.trim() || "Your Name";
  doc.setProperties({ title: `${name} — Resume`, creator: "TryTools" });

  let y = MARGIN;

  const ensure = (needed: number) => {
    if (y + needed > PAGE_H - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const heading = (label: string) => {
    ensure(44);
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text(label.toUpperCase(), MARGIN, y + 10);
    y += 16;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.8);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 10;
  };

  const paragraph = (
    text: string,
    opts: { size?: number; color?: Rgb; bullet?: boolean } = {}
  ) => {
    const size = opts.size ?? 9.6;
    const color = opts.color ?? SLATE;
    const indent = opts.bullet ? 11 : 0;
    const lineHeight = size * 1.4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, CONTENT_W - indent) as string[];
    lines.forEach((line, index) => {
      ensure(lineHeight);
      if (opts.bullet && index === 0) doc.text("•", MARGIN, y + size);
      doc.text(line, MARGIN + indent, y + size);
      y += lineHeight;
    });
  };

  /* ---------- Name, title and contact ---------- */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  doc.text(name, MARGIN, y + 22);
  y += 30;

  if (resume.title.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    doc.setTextColor(...SLATE);
    doc.text(resume.title.trim(), MARGIN, y + 11);
    y += 17;
  }

  const contact = resumeContactLine(resume);
  if (contact) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    const contactLines = doc.splitTextToSize(contact, CONTENT_W) as string[];
    contactLines.forEach((line) => {
      ensure(13);
      doc.text(line, MARGIN, y + 9);
      y += 13;
    });
  }

  /* ---------- Summary ---------- */
  const summary = resume.summary.trim();
  if (summary) {
    heading("Summary");
    paragraph(summary);
  }

  /* ---------- Experience ---------- */
  const jobs = resume.experience.filter(
    (job) => job.role.trim() || job.company.trim() || job.description.trim() || job.dates.trim()
  );
  if (jobs.length) {
    heading("Experience");
    jobs.forEach((job, index) => {
      if (index > 0) y += 8;
      ensure(18);
      const role = job.role.trim() || "Role";
      const dates = job.dates.trim();
      const company = job.company.trim();
      const roleSize = 10.5;
      const lineHeight = roleSize * 1.4;
      let datesWidth = 0;
      if (dates) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        datesWidth = doc.getTextWidth(dates);
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(roleSize);
      const roleLines = doc.splitTextToSize(role, CONTENT_W - (dates ? datesWidth + 14 : 0)) as string[];
      doc.setTextColor(...INK);
      doc.text(roleLines[0] ?? role, MARGIN, y + roleSize);
      if (dates) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(...MUTED);
        doc.text(dates, PAGE_W - MARGIN, y + roleSize, { align: "right" });
      }
      y += lineHeight;
      for (const extra of roleLines.slice(1)) paragraph(extra, { size: roleSize, color: INK });
      if (company) paragraph(company, { size: 9.8, color: MUTED });
      job.description
        .split("\n")
        .map(stripBullet)
        .filter(Boolean)
        .forEach((line) => paragraph(line, { size: 9.6, bullet: true }));
    });
  }

  /* ---------- Education ---------- */
  const schools = resume.education.filter(
    (item) => item.degree.trim() || item.school.trim() || item.dates.trim()
  );
  if (schools.length) {
    heading("Education");
    schools.forEach((item, index) => {
      if (index > 0) y += 7;
      ensure(16);
      const degree = item.degree.trim() || "Qualification";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...INK);
      const degreeLines = doc.splitTextToSize(degree, CONTENT_W) as string[];
      for (const line of degreeLines) {
        ensure(15);
        doc.text(line, MARGIN, y + 10.5);
        y += 14.5;
      }
      const detail = [item.school.trim(), item.dates.trim()].filter(Boolean).join(" · ");
      if (detail) paragraph(detail, { size: 9.6, color: MUTED });
    });
  }

  /* ---------- Skills ---------- */
  const skills = parseSkills(resume.skills);
  if (skills.length) {
    heading("Skills");
    paragraph(skills.join(" · "));
  }

  return doc.output("blob");
}

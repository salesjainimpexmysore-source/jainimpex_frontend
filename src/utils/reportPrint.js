// Shared "Print / Save as PDF" helper for financial statements.
// Opens a clean, A4-friendly print window with a standard header and the
// supplied HTML body, then triggers the browser print dialog (Save as PDF).

const escapeHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * @param {Object} opts
 * @param {string} opts.title       - report title, e.g. "Trial Balance"
 * @param {string} [opts.companyName]
 * @param {string[]} [opts.metaLines] - small lines under the title (period, FY, generated date)
 * @param {string} opts.bodyHtml    - the report's HTML (tables etc.)
 */
export const printReport = ({ title, companyName, metaLines = [], bodyHtml }) => {
  const company = companyName || "Company";
  const meta = metaLines.filter(Boolean).map((m) => `<div class="meta">${escapeHtml(m)}</div>`).join("");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1a1a1a; margin: 24px; font-size: 12px; }
  .doc-head { text-align: center; border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 14px; }
  .company { font-size: 18px; font-weight: 700; }
  .title { font-size: 15px; font-weight: 700; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
  .meta { font-size: 11px; color: #555; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #ccc; padding: 5px 8px; }
  th { background: #f0f0f0; text-align: left; font-size: 11px; text-transform: uppercase; }
  td.num, th.num { text-align: right; }
  .grp { background: #f6f6f6; font-weight: 700; }
  .total { background: #333; color: #fff; font-weight: 700; }
  .sub { background: #fafafa; font-weight: 600; }
  .section-title { font-weight:700; margin: 14px 0 4px; font-size: 13px; }
  .footer { margin-top: 24px; font-size: 10px; color: #888; text-align: center; }
  @media print { body { margin: 12mm; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="doc-head">
    <div class="company">${escapeHtml(company)}</div>
    <div class="title">${escapeHtml(title)}</div>
    ${meta}
  </div>
  ${bodyHtml}
  <div class="footer">Generated from Jain Impex CRM on ${new Date().toLocaleString("en-IN")}</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=1000,height=700");
  if (!w) {
    alert("Please allow pop-ups to print/export this report.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
};

/** Format a number as INR for print tables */
export const inr = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

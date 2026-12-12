function getTodayISO() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function getCurrentMonthRange() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const label = now.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return { start: fmt(first), end: fmt(last), label };
}
function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number.isFinite(value) ? value : 0);
}
function formatNumber(value, decimals = 2) {
  return (Number.isFinite(value) ? value : 0).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}
function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function downloadCSV(filename, rows) {
  const escapeCell = (cell) => {
    let str = String(cell ?? "");
    // Prevent CSV formula injection in Excel / Google Sheets
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csvContent = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}
export {
  cn,
  downloadCSV,
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentMonthRange,
  getTodayISO,
  round2
};

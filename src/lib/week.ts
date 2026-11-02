export function singaporeWeekStart(date = new Date()) {
  const local = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Singapore" }));
  const day = local.getDay();
  local.setDate(local.getDate() - ((day + 6) % 7));
  local.setHours(0, 0, 0, 0);
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
}

export function previousWeekStart(date = new Date()) {
  const current = singaporeWeekStart(date);
  const [year, month, day] = current.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 7));
  return `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, "0")}-${String(previous.getUTCDate()).padStart(2, "0")}`;
}

export function isWeekStart(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).getUTCDay() === 1;
}

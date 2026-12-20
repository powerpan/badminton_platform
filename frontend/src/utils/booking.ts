import type { SlotItem } from "../api/court";

export interface TimeRange { start_time: string; end_time: string }

export function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function rangePrice(hourlyCents: number, range: TimeRange) {
  return Math.floor(hourlyCents * (timeToMinutes(range.end_time) - timeToMinutes(range.start_time)) / 60);
}

export function remainingSeconds(value: string | null | undefined, now: number) {
  if (!value) return 0;
  const deadline = new Date(value.replace(" ", "T")).getTime();
  return Number.isFinite(deadline) ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
}

export function countdownText(value: string | null | undefined, now: number) {
  const seconds = remainingSeconds(value, now);
  if (!seconds) return "已到期，等待刷新";
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatDeadline(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value.replace(" ", "T"));
  if (!Number.isFinite(date.getTime())) return "-";
  return date.toLocaleString("zh-CN", { hour12: false, year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export interface BookingRange extends TimeRange { court_id: number }

export function changeSelection(current: BookingRange[], choice: BookingRange, maxMinutes: number, dailyLimit: number, addOnly = false) {
  const contains = (item: BookingRange) => item.court_id === choice.court_id
    && item.start_time <= choice.start_time && item.end_time >= choice.end_time;
  const next: BookingRange[] = [];
  if (!addOnly && current.some(contains)) {
    for (const item of current) {
      if (!contains(item)) next.push(item);
      else {
        if (item.start_time < choice.start_time) next.push({ ...item, end_time: choice.start_time });
        if (item.end_time > choice.end_time) next.push({ ...item, start_time: choice.end_time });
      }
    }
  } else {
    const sorted = [...current, choice].sort((a, b) => a.court_id - b.court_id || a.start_time.localeCompare(b.start_time));
    for (const item of sorted) {
      const last = next[next.length - 1];
      if (last?.court_id === item.court_id && last.end_time >= item.start_time) {
        if (item.end_time > last.end_time) last.end_time = item.end_time;
      } else next.push({ ...item });
    }
  }
  if (next.some(item => timeToMinutes(item.end_time) - timeToMinutes(item.start_time) > maxMinutes)) {
    return { ranges: current, error: `同一场地最多连续预约 ${maxMinutes} 分钟` };
  }
  const limit = Math.min(dailyLimit, 50);
  if (next.length > limit) return { ranges: current, error: `本次最多可选 ${limit} 场，请先移除部分场次` };
  return { ranges: next, error: '' };
}

export function stillAvailable(item: BookingRange, slots: SlotItem[], maxMinutes: number) {
  if (timeToMinutes(item.end_time) - timeToMinutes(item.start_time) > maxMinutes) return false;
  let start = item.start_time;
  for (const slot of slots) {
    if (slot.start_time < item.start_time || slot.start_time >= item.end_time) continue;
    if (slot.start_time !== start || slot.status !== 'available') return false;
    start = slot.end_time;
  }
  return start === item.end_time;
}

export function quoteRange(item: BookingRange, hourly: number, discount: number) {
  const original = rangePrice(hourly, item);
  return { original, payable: Math.floor(original * discount / 100) };
}

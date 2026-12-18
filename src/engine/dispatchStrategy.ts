export type AreaGroup = "SAME_WARD" | "NEARBY_WARD";
export type PriceTier = "EQUAL" | "LOWER" | "HIGHER";
export type DispatchWindowMode = "SEQUENTIAL_DAY" | "BROADCAST_NIGHT" | "STOPPED";

export type DeviceStatus =
  | "QUEUED"
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "TAKEN_DIRECT_B"
  | "CANCELLED";

export type BookingSimStatus =
  | "SEARCHING_PROVIDER"
  | "PROVIDER_MATCHED"
  | "CONFIRMED"
  | "CANCELLED_AUTO_REFUND";

export interface TierSpec {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  code: string;
  shortLabel: string;
  areaGroup: AreaGroup;
  priceTier: PriceTier;
  weight: number;
  numerator: number; // 30, 24, 18, 18, 12, 6
}

export const TIER_SPECS: readonly TierSpec[] = [
  { tier: 1, code: "TH1", shortLabel: "Cùng phường (=)", areaGroup: "SAME_WARD", priceTier: "EQUAL", weight: 5, numerator: 30 },
  { tier: 2, code: "TH2", shortLabel: "Cùng phường (<)", areaGroup: "SAME_WARD", priceTier: "LOWER", weight: 4, numerator: 24 },
  { tier: 3, code: "TH3", shortLabel: "Cùng phường (>)", areaGroup: "SAME_WARD", priceTier: "HIGHER", weight: 3, numerator: 18 },
  { tier: 4, code: "TH4", shortLabel: "≤5km (=)", areaGroup: "NEARBY_WARD", priceTier: "EQUAL", weight: 3, numerator: 18 },
  { tier: 5, code: "TH5", shortLabel: "≤5km (<)", areaGroup: "NEARBY_WARD", priceTier: "LOWER", weight: 2, numerator: 12 },
  { tier: 6, code: "TH6", shortLabel: "≤5km (>)", areaGroup: "NEARBY_WARD", priceTier: "HIGHER", weight: 1, numerator: 6 },
] as const;

export const MAX_OFFER_WAIT_SECONDS = 3600; // 1h max / 1 BM
export const MIN_OFFER_WAIT_SECONDS = 15;
export const STOP_BEFORE_START_MS = 60 * 60 * 1000;

export interface SimDevice {
  id: string;
  position: number;
  fullName: string;
  phone: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  sourceGroup: 1 | 2 | 3 | 4 | 5 | 6;
  isCascaded: boolean;
  areaGroup: AreaGroup;
  wardName: string;
  distanceKm: number;
  priceTier: PriceTier;
  baseRate: number;
  totalAmount: number;
  diffAmount: number;
  rating: number;
  experienceYears: number;
  allocatedSeconds: number;
  status: DeviceStatus;
  offeredAtMs: number | null;
  deadlineAtMs: number | null;
  respondedAtMs: number | null;
  releaseReason?: string;
}

export interface SimLogEntry {
  id: string;
  simTimeMs: number;
  kind: "info" | "success" | "warn" | "danger";
  message: string;
}

export interface SimPreset {
  id: string;
  label: string;
  description: string;
  deviceCount: number;
  /** VN local ISO-like string without offset, e.g. "2026-12-18T14:00:00" */
  startClockVn: string;
  /** Shift start in VN local time */
  shiftStartVn: string;
  baseAmount: number;
}

export const SIM_PRESETS: SimPreset[] = [
  {
    id: "day-20",
    label: "Case 2 · Ban ngày (20 máy)",
    description: "06:00–22:30 đẩy tuần tự 1-by-1, chia 6 bậc X/6, kẹp trần 1h/BM.",
    deviceCount: 20,
    startClockVn: "2026-12-18T09:00:00",
    shiftStartVn: "2026-12-18T18:00:00",
    baseAmount: 480000,
  },
  {
    id: "day-60",
    label: "Stress Test · 60 máy",
    description: "60 bảo mẫu phân bổ 6 bậc + cascade fill, test hiệu năng & Auto-Bot.",
    deviceCount: 60,
    startClockVn: "2026-12-18T10:00:00",
    shiftStartVn: "2026-12-18T19:00:00",
    baseAmount: 480000,
  },
  {
    id: "day-100",
    label: "Max Load · 100 máy",
    description: "100 máy bảo mẫu đồng thời, kiểm tra tốc độ chia bậc và lọc trạng thái.",
    deviceCount: 100,
    startClockVn: "2026-12-18T08:30:00",
    shiftStartVn: "2026-12-18T20:00:00",
    baseAmount: 480000,
  },
  {
    id: "short-1h",
    label: "Case 3 · Ca ngắn 1h (24 máy)",
    description: "Chỉ còn 1 tiếng trước mốc Start-1h → chia tỷ lệ 30Y/18X .. 6Y/18X rất gấp.",
    deviceCount: 24,
    startClockVn: "2026-12-18T14:00:00",
    shiftStartVn: "2026-12-18T16:00:00",
    baseAmount: 360000,
  },
  {
    id: "night-broadcast",
    label: "Case 4 · Ban đêm Broadcast (40 máy)",
    description: "22:31–05:59 đổ chuông đồng loạt toàn bộ 40 máy tới 06:00 sáng hôm sau.",
    deviceCount: 40,
    startClockVn: "2026-12-18T22:31:00",
    shiftStartVn: "2026-12-19T14:00:00",
    baseAmount: 480000,
  },
  {
    id: "early-shift",
    label: "Case 8 · Ca sáng sớm 07:00 (20 máy)",
    description: "Ca < 08:00: Round chạy 21:31→22:30, dừng đẩy 22:30, hạn PH chốt 23:00.",
    deviceCount: 20,
    startClockVn: "2026-12-18T21:31:00",
    shiftStartVn: "2026-12-19T07:00:00",
    baseAmount: 480000,
  },
];

const VN_OFFSET_MS = 7 * 3600 * 1000;

export function parseVnClockMs(vnIso: string): number {
  // vnIso: "YYYY-MM-DDTHH:mm:ss" -> treat as UTC+7
  const normalized = vnIso.length === 16 ? `${vnIso}:00` : vnIso;
  return Date.parse(`${normalized}+07:00`);
}

export function formatVnClock(ms: number): string {
  const d = new Date(ms + VN_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${hh}:${mm}:${ss} · ${dd}/${mo}`;
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function getVnHourMinute(ms: number): { hour: number; minute: number; minutesOfDay: number; ymd: string } {
  const d = new Date(ms + VN_OFFSET_MS);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return { hour, minute, minutesOfDay: hour * 60 + minute, ymd: `${y}-${m}-${day}` };
}

export function computeDeadlines(nowMs: number, shiftStartMs: number) {
  const shiftParts = getVnHourMinute(shiftStartMs);
  const isEarlyMorningShift = shiftParts.hour < 8;

  let stopPushAtMs = shiftStartMs - STOP_BEFORE_START_MS;
  let parentAcceptDeadlineAtMs = shiftStartMs;

  if (isEarlyMorningShift) {
    // Previous evening 22:30 stop push, 23:00 parent accept deadline
    const prevDayMs = shiftStartMs - 24 * 3600 * 1000;
    const prevYmd = getVnHourMinute(prevDayMs).ymd;
    stopPushAtMs = parseVnClockMs(`${prevYmd}T22:30:00`);
    parentAcceptDeadlineAtMs = parseVnClockMs(`${prevYmd}T23:00:00`);
  }

  const nowParts = getVnHourMinute(nowMs);
  const isNight = nowParts.minutesOfDay >= 22 * 60 + 31 || nowParts.minutesOfDay < 6 * 60;

  let nextMorning0600Ms: number;
  if (nowParts.minutesOfDay < 6 * 60) {
    nextMorning0600Ms = parseVnClockMs(`${nowParts.ymd}T06:00:00`);
  } else {
    const tomorrowYmd = getVnHourMinute(nowMs + 24 * 3600 * 1000).ymd;
    nextMorning0600Ms = parseVnClockMs(`${tomorrowYmd}T06:00:00`);
  }

  let mode: DispatchWindowMode = isNight ? "BROADCAST_NIGHT" : "SEQUENTIAL_DAY";
  if (nowMs >= stopPushAtMs) {
    mode = "STOPPED";
  }

  return {
    mode,
    isEarlyMorningShift,
    stopPushAtMs,
    parentAcceptDeadlineAtMs,
    nextMorning0600Ms,
    shouldStopPushing: nowMs >= stopPushAtMs,
    parentExpired: nowMs >= parentAcceptDeadlineAtMs,
  };
}

const FIRST_NAMES = [
  "Nguyễn Thị Lan", "Trần Thu Hà", "Lê Minh Anh", "Phạm Hải Yến", "Hoàng Ngọc Mai",
  "Vũ Phương Thảo", "Đặng Khánh Linh", "Bùi Thanh Tâm", "Đỗ Bảo Ngọc", "Hồ Quỳnh Hương",
  "Ngô Thùy Dương", "Dương Kim Ngân", "Lý Mỹ Hạnh", "Phan Diệu Linh", "Võ Ánh Tuyết",
  "Trịnh Hoài An", "Đinh Minh Châu", "Lâm Kiều Trinh", "Mai Gia Hân", "Cao Thảo Vy",
];

const NEARBY_WARDS = ["P. Dịch Vọng", "P. Nghĩa Tân", "P. Quan Hoa", "P. Yên Hòa", "P. Trung Hòa", "P. Mai Dịch"];

export function generateSimulatedDevices(
  count: number,
  nowMs: number,
  shiftStartMs: number,
  baseAmount: number
): SimDevice[] {
  const safeCount = Math.max(6, Math.min(100, count));
  const { stopPushAtMs } = computeDeadlines(nowMs, shiftStartMs);
  const rawYSeconds = Math.max(60, Math.floor((stopPushAtMs - nowMs) / 1000));

  // Create raw pool distributed unevenly across 6 groups to demonstrate cascade fill
  const rawByGroup: Record<number, Array<{
    fullName: string;
    phone: string;
    sourceGroup: 1 | 2 | 3 | 4 | 5 | 6;
    areaGroup: AreaGroup;
    wardName: string;
    distanceKm: number;
    priceTier: PriceTier;
    baseRate: number;
    totalAmount: number;
    diffAmount: number;
    rating: number;
    experienceYears: number;
  }>> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

  for (let i = 0; i < safeCount; i++) {
    // Weighted distribution across groups 1..6
    const groupIdx = ((i % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
    const spec = TIER_SPECS[groupIdx - 1];
    const diff =
      spec.priceTier === "EQUAL"
        ? 0
        : spec.priceTier === "LOWER"
        ? -((1 + (i % 3)) * 20000)
        : (1 + (i % 4)) * 25000;
    const totalAmount = Math.max(120000, baseAmount + diff);
    const nameBase = FIRST_NAMES[i % FIRST_NAMES.length];
    const suffix = i >= FIRST_NAMES.length ? ` #${i + 1}` : "";
    rawByGroup[groupIdx].push({
      fullName: `${nameBase}${suffix}`,
      phone: `09${String(10000000 + i * 137).slice(0, 8)}`,
      sourceGroup: groupIdx,
      areaGroup: spec.areaGroup,
      wardName: spec.areaGroup === "SAME_WARD" ? "P. Cầu Giấy (Cùng phường)" : NEARBY_WARDS[i % NEARBY_WARDS.length],
      distanceKm: spec.areaGroup === "SAME_WARD" ? Number((0.4 + (i % 12) * 0.1).toFixed(1)) : Number((1.6 + (i % 32) * 0.1).toFixed(1)),
      priceTier: spec.priceTier,
      baseRate: Math.round(totalAmount / 4),
      totalAmount,
      diffAmount: diff,
      rating: Number((4.5 + (i % 6) * 0.09).toFixed(1)),
      experienceYears: 1 + (i % 8),
    });
  }

  // Cascade fill into 6 equal slots (X/6)
  const baseQuota = Math.floor(safeCount / 6);
  const remainder = safeCount % 6;
  const devices: SimDevice[] = [];
  let pos = 1;

  for (let t = 1; t <= 6; t++) {
    const target = baseQuota + (t <= remainder ? 1 : 0);
    const spec = TIER_SPECS[t - 1];
    const rawPerBm = Math.floor((spec.numerator * rawYSeconds) / (18 * safeCount));
    const allocatedSeconds = Math.max(MIN_OFFER_WAIT_SECONDS, Math.min(MAX_OFFER_WAIT_SECONDS, rawPerBm));

    let filled = 0;
    for (let src = t; src <= 6 && filled < target; src++) {
      while (rawByGroup[src].length > 0 && filled < target) {
        const cand = rawByGroup[src].shift()!;
        devices.push({
          id: `sim-bm-${String(pos).padStart(3, "0")}`,
          position: pos,
          fullName: cand.fullName,
          phone: cand.phone,
          tier: t as 1 | 2 | 3 | 4 | 5 | 6,
          sourceGroup: cand.sourceGroup,
          isCascaded: cand.sourceGroup !== t,
          areaGroup: cand.areaGroup,
          wardName: cand.wardName,
          distanceKm: cand.distanceKm,
          priceTier: cand.priceTier,
          baseRate: cand.baseRate,
          totalAmount: cand.totalAmount,
          diffAmount: cand.diffAmount,
          rating: cand.rating,
          experienceYears: cand.experienceYears,
          allocatedSeconds,
          status: "QUEUED",
          offeredAtMs: null,
          deadlineAtMs: null,
          respondedAtMs: null,
        });
        pos++;
        filled++;
      }
    }
  }

  return devices;
}

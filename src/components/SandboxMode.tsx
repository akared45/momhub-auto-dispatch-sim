import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  Clock,
  FastForward,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sun,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import {
  BookingSimStatus,
  DeviceStatus,
  SIM_PRESETS,
  SimDevice,
  SimLogEntry,
  SimPreset,
  TIER_SPECS,
  computeDeadlines,
  formatCountdown,
  formatVnClock,
  formatVnd,
  generateSimulatedDevices,
  parseVnClockMs,
} from "../engine/dispatchStrategy";

type Speed = 1 | 10 | 60 | 300;
type StatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "QUEUED" | "DONE";

export function SandboxMode() {
  const [presetId, setPresetId] = useState<string>(SIM_PRESETS[0].id);
  const [deviceCount, setDeviceCount] = useState<number>(SIM_PRESETS[0].deviceCount);
  const [simNowMs, setSimNowMs] = useState<number>(() => parseVnClockMs(SIM_PRESETS[0].startClockVn));
  const [shiftStartMs, setShiftStartMs] = useState<number>(() => parseVnClockMs(SIM_PRESETS[0].shiftStartVn));
  const [baseAmount, setBaseAmount] = useState<number>(SIM_PRESETS[0].baseAmount);

  const [devices, setDevices] = useState<SimDevice[]>(() =>
    generateSimulatedDevices(
      SIM_PRESETS[0].deviceCount,
      parseVnClockMs(SIM_PRESETS[0].startClockVn),
      parseVnClockMs(SIM_PRESETS[0].shiftStartVn),
      SIM_PRESETS[0].baseAmount
    )
  );
  const [bookingStatus, setBookingStatus] = useState<BookingSimStatus>("SEARCHING_PROVIDER");
  const [confirmedDeviceId, setConfirmedDeviceId] = useState<string | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [speed, setSpeed] = useState<Speed>(60);
  const [autoBot, setAutoBot] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [tierFilter, setTierFilter] = useState<number>(0);
  const [logs, setLogs] = useState<SimLogEntry[]>([]);

  const logSeqRef = useRef(1);
  const pushLog = useCallback((timeMs: number, kind: SimLogEntry["kind"], message: string) => {
    const id = `log-${logSeqRef.current++}`;
    setLogs((prev) => [{ id, simTimeMs: timeMs, kind, message }, ...prev].slice(0, 120));
  }, []);

  const loadScenario = useCallback(
    (preset: SimPreset, overrideCount?: number) => {
      const count = overrideCount ?? preset.deviceCount;
      const nowMs = parseVnClockMs(preset.startClockVn);
      const shiftMs = parseVnClockMs(preset.shiftStartVn);
      setPresetId(preset.id);
      setDeviceCount(count);
      setSimNowMs(nowMs);
      setShiftStartMs(shiftMs);
      setBaseAmount(preset.baseAmount);
      setDevices(generateSimulatedDevices(count, nowMs, shiftMs, preset.baseAmount));
      setBookingStatus("SEARCHING_PROVIDER");
      setConfirmedDeviceId(null);
      setRunning(false);
      setLogs([
        {
          id: `log-${logSeqRef.current++}`,
          simTimeMs: nowMs,
          kind: "info",
          message: `Khởi tạo ${count} máy bảo mẫu (${preset.label}) · Ca bắt đầu ${formatVnClock(shiftMs)}.`,
        },
      ]);
    },
    []
  );

  // Core dispatch reconciliation step for any timestamp
  const reconcileAt = useCallback(
    (nowMs: number, currentDevices: SimDevice[], currentStatus: BookingSimStatus) => {
      if (currentStatus === "CONFIRMED" || currentStatus === "CANCELLED_AUTO_REFUND") {
        return { nextDevices: currentDevices, nextStatus: currentStatus };
      }

      const dl = computeDeadlines(nowMs, shiftStartMs);
      let nextDevices = currentDevices.map((d) => ({ ...d }));
      let changed = false;

      // 1. Expire any PENDING whose deadline passed
      for (const d of nextDevices) {
        if (d.status === "PENDING" && d.deadlineAtMs !== null && nowMs >= d.deadlineAtMs) {
          d.status = "EXPIRED";
          d.respondedAtMs = nowMs;
          changed = true;
          pushLog(nowMs, "warn", `#${d.position} ${d.fullName} (TH${d.tier}) hết thời gian chờ → EXPIRED.`);
        }
      }

      const acceptedCount = nextDevices.filter((d) => d.status === "ACCEPTED").length;

      // 2. Check parent accept deadline (early shift 23:00 or shift start)
      if (dl.parentExpired) {
        for (const d of nextDevices) {
          if (d.status === "PENDING" || d.status === "QUEUED" || d.status === "ACCEPTED") {
            d.status = "CANCELLED";
          }
        }
        pushLog(
          nowMs,
          "danger",
          dl.isEarlyMorningShift
            ? "Chạm mốc 23:00 (ca sáng sớm) mà PH chưa chốt → Tự động hủy đơn & hoàn tiền 100%."
            : "Quá giờ vào ca mà PH chưa chốt → Tự động hủy đơn & hoàn tiền 100%."
        );
        return { nextDevices, nextStatus: "CANCELLED_AUTO_REFUND" as BookingSimStatus };
      }

      // 3. Check stopPushAt (Start - 1h or 22:30 for early shift)
      if (dl.shouldStopPushing) {
        let expiredAny = false;
        for (const d of nextDevices) {
          if (d.status === "PENDING") {
            d.status = "EXPIRED";
            d.respondedAtMs = nowMs;
            expiredAny = true;
          }
        }
        if (acceptedCount === 0) {
          for (const d of nextDevices) {
            if (d.status === "QUEUED") d.status = "CANCELLED";
          }
          pushLog(
            nowMs,
            "danger",
            dl.isEarlyMorningShift
              ? "Chạm 22:30 chưa có BM nào nhận → Dừng Round, hủy đơn & hoàn tiền 100%."
              : "Chạm mốc Start ca - 1 tiếng chưa có BM nào nhận → Hủy đơn & hoàn tiền 100%."
          );
          return { nextDevices, nextStatus: "CANCELLED_AUTO_REFUND" as BookingSimStatus };
        }
        if (expiredAny) {
          pushLog(
            nowMs,
            "warn",
            `Dừng đẩy mới (đã có ${acceptedCount} BM nhận) → Chờ PH chốt trước ${formatVnClock(dl.parentAcceptDeadlineAtMs)}.`
          );
        }
        return {
          nextDevices,
          nextStatus: "PROVIDER_MATCHED" as BookingSimStatus,
        };
      }

      // 4. Push offers depending on mode (SEQUENTIAL_DAY vs BROADCAST_NIGHT)
      if (dl.mode === "BROADCAST_NIGHT") {
        const queued = nextDevices.filter((d) => d.status === "QUEUED");
        if (queued.length > 0) {
          const nightDeadline = Math.min(dl.nextMorning0600Ms, dl.stopPushAtMs);
          for (const d of queued) {
            d.status = "PENDING";
            d.offeredAtMs = nowMs;
            d.deadlineAtMs = nightDeadline;
          }
          changed = true;
          pushLog(
            nowMs,
            "info",
            `Chế độ Ban Đêm (22:31–05:59): Broadcast đồng loạt tới ${queued.length} máy bảo mẫu (hạn tới ${formatVnClock(nightDeadline)}).`
          );
        }
      } else {
        // SEQUENTIAL_DAY: 1 ringing at a time
        const ringing = nextDevices.filter((d) => d.status === "PENDING");
        if (ringing.length === 0) {
          const nextCand = nextDevices.find((d) => d.status === "QUEUED");
          if (nextCand) {
            const deadline = Math.min(nowMs + nextCand.allocatedSeconds * 1000, dl.stopPushAtMs);
            nextCand.status = "PENDING";
            nextCand.offeredAtMs = nowMs;
            nextCand.deadlineAtMs = deadline;
            changed = true;
            pushLog(
              nowMs,
              "info",
              `Đổ chuông máy #${nextCand.position} ${nextCand.fullName} (TH${nextCand.tier} · ${Math.round((deadline - nowMs) / 1000)}s).`
            );
          }
        }
      }

      const nextStatus: BookingSimStatus =
        acceptedCount > 0 ? "PROVIDER_MATCHED" : "SEARCHING_PROVIDER";

      return { nextDevices: changed ? nextDevices : currentDevices, nextStatus };
    },
    [pushLog, shiftStartMs]
  );

  // Simulation tick loop (delta-time normalized, clamped)
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!running || bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND") {
      lastFrameRef.current = null;
      return;
    }

    const timer = window.setInterval(() => {
      const nowPerf = performance.now();
      const rawDtSec = lastFrameRef.current ? (nowPerf - lastFrameRef.current) / 1000 : 0.25;
      lastFrameRef.current = nowPerf;
      const dtSec = Math.min(rawDtSec, 0.5);
      const simDeltaMs = Math.round(dtSec * speed * 1000);

      setSimNowMs((prevNow) => {
        const nextNow = prevNow + simDeltaMs;
        setDevices((prevDevs) => {
          let working = prevDevs;
          // Auto-Bot: randomly respond on PENDING devices
          if (autoBot) {
            const pending = working.filter((d) => d.status === "PENDING");
            if (pending.length > 0 && Math.random() < 0.22) {
              const pick = pending[Math.floor(Math.random() * pending.length)];
              const roll = Math.random();
              if (roll < 0.24) {
                working = working.map((d) =>
                  d.id === pick.id ? { ...d, status: "ACCEPTED", respondedAtMs: nextNow } : d
                );
                pushLog(nextNow, "success", `[Auto-Bot] #${pick.position} ${pick.fullName} bấm NHẬN ĐƠN.`);
              } else if (roll < 0.85) {
                working = working.map((d) =>
                  d.id === pick.id ? { ...d, status: "REJECTED", respondedAtMs: nextNow } : d
                );
                pushLog(nextNow, "warn", `[Auto-Bot] #${pick.position} ${pick.fullName} bấm TỪ CHỐI.`);
              } else {
                working = working.map((d) =>
                  d.id === pick.id
                    ? { ...d, status: "TAKEN_DIRECT_B", respondedAtMs: nextNow, releaseReason: "TAKEN_DIRECT_BOOKING" }
                    : d
                );
                pushLog(
                  nextNow,
                  "warn",
                  `[Auto-Bot] #${pick.position} ${pick.fullName} nhận Đơn B trực tiếp → Tự loại khỏi Đơn A & đẩy tiếp.`
                );
              }
            }
          }

          const { nextDevices, nextStatus } = reconcileAt(nextNow, working, bookingStatus);
          setBookingStatus(nextStatus);
          if (nextStatus === "CANCELLED_AUTO_REFUND") {
            setRunning(false);
          }
          return nextDevices;
        });
        return nextNow;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [running, speed, autoBot, bookingStatus, reconcileAt, pushLog]);

  // Manual start / trigger first ring
  const handleToggleRun = () => {
    if (!running) {
      const { nextDevices, nextStatus } = reconcileAt(simNowMs, devices, bookingStatus);
      setDevices(nextDevices);
      setBookingStatus(nextStatus);
      setRunning(true);
    } else {
      setRunning(false);
    }
  };

  const handleJumpMinutes = (minutes: number) => {
    const nextNow = simNowMs + minutes * 60 * 1000;
    setSimNowMs(nextNow);
    const { nextDevices, nextStatus } = reconcileAt(nextNow, devices, bookingStatus);
    setDevices(nextDevices);
    setBookingStatus(nextStatus);
    if (nextStatus === "CANCELLED_AUTO_REFUND") setRunning(false);
  };

  const handleDeviceAction = (deviceId: string, action: "ACCEPT" | "REJECT" | "DIRECT_B") => {
    if (bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND") return;
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    const updated = devices.map((d) => {
      if (d.id !== deviceId) return d;
      if (action === "ACCEPT") return { ...d, status: "ACCEPTED" as DeviceStatus, respondedAtMs: simNowMs };
      if (action === "REJECT") return { ...d, status: "REJECTED" as DeviceStatus, respondedAtMs: simNowMs };
      return {
        ...d,
        status: "TAKEN_DIRECT_B" as DeviceStatus,
        respondedAtMs: simNowMs,
        releaseReason: "TAKEN_DIRECT_BOOKING",
      };
    });

    if (action === "ACCEPT") {
      pushLog(simNowMs, "success", `Máy #${target.position} ${target.fullName} (TH${target.tier}) bấm NHẬN ĐƠN.`);
    } else if (action === "REJECT") {
      pushLog(simNowMs, "warn", `Máy #${target.position} ${target.fullName} bấm TỪ CHỐI → Đẩy ứng viên kế tiếp.`);
    } else {
      pushLog(
        simNowMs,
        "warn",
        `Máy #${target.position} ${target.fullName} nhận Đơn B đặt trực tiếp (không khóa Filter) → Tự loại khỏi Đơn A.`
      );
    }

    const { nextDevices, nextStatus } = reconcileAt(simNowMs, updated, bookingStatus);
    setDevices(nextDevices);
    setBookingStatus(nextStatus);
  };

  const handleParentConfirm = (deviceId: string) => {
    const chosen = devices.find((d) => d.id === deviceId);
    if (!chosen) return;
    setDevices((prev) =>
      prev.map((d) => {
        if (d.id === deviceId) return d;
        if (d.status === "PENDING" || d.status === "QUEUED" || d.status === "ACCEPTED") {
          return { ...d, status: "CANCELLED", releaseReason: "PARENT_CONFIRMED_OTHER" };
        }
        return d;
      })
    );
    setConfirmedDeviceId(deviceId);
    setBookingStatus("CONFIRMED");
    setRunning(false);
    pushLog(
      simNowMs,
      "success",
      `Phụ huynh chốt #${chosen.position} ${chosen.fullName} (${formatVnd(chosen.totalAmount)}) → Dừng Round ngay lập tức & hủy toàn bộ offer dư!`
    );
  };

  const deadlines = useMemo(() => computeDeadlines(simNowMs, shiftStartMs), [simNowMs, shiftStartMs]);

  const counts = useMemo(() => {
    let pending = 0,
      accepted = 0,
      rejected = 0,
      expired = 0,
      queued = 0,
      directB = 0;
    for (const d of devices) {
      if (d.status === "PENDING") pending++;
      else if (d.status === "ACCEPTED") accepted++;
      else if (d.status === "REJECTED") rejected++;
      else if (d.status === "EXPIRED") expired++;
      else if (d.status === "QUEUED") queued++;
      else if (d.status === "TAKEN_DIRECT_B") directB++;
    }
    return { pending, accepted, rejected, expired, queued, directB };
  }, [devices]);

  const acceptedDevices = useMemo(() => devices.filter((d) => d.status === "ACCEPTED"), [devices]);

  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      if (tierFilter > 0 && d.tier !== tierFilter) return false;
      if (statusFilter === "PENDING") return d.status === "PENDING";
      if (statusFilter === "ACCEPTED") return d.status === "ACCEPTED";
      if (statusFilter === "QUEUED") return d.status === "QUEUED";
      if (statusFilter === "DONE")
        return ["REJECTED", "EXPIRED", "TAKEN_DIRECT_B", "CANCELLED"].includes(d.status);
      return true;
    });
  }, [devices, statusFilter, tierFilter]);

  return (
    <div>
      {/* Presets */}
      <div className="preset-bar">
        {SIM_PRESETS.map((p) => (
          <button
            key={p.id}
            className={`preset-btn ${presetId === p.id ? "active" : ""}`}
            onClick={() => loadScenario(p)}
            title={p.description}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Control Bar */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <button
              className={`btn ${running ? "btn-amber" : "btn-brand"}`}
              onClick={handleToggleRun}
              disabled={bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND"}
            >
              {running ? <Pause size={15} /> : <Play size={15} />}
              {running ? "Tạm dừng" : "Chạy Round"}
            </button>

            <button className="btn" onClick={() => loadScenario(SIM_PRESETS.find((x) => x.id === presetId) ?? SIM_PRESETS[0], deviceCount)}>
              <RotateCcw size={14} /> Reset
            </button>

            <div className="mode-tabs" aria-label="Tốc độ tua">
              {([1, 10, 60, 300] as Speed[]).map((s) => (
                <button
                  key={s}
                  className={`mode-tab ${speed === s ? "active" : ""}`}
                  style={{ padding: "5px 10px", fontSize: 12 }}
                  onClick={() => setSpeed(s)}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button className="btn btn-sm" onClick={() => handleJumpMinutes(5)} disabled={bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND"}>
              <FastForward size={13} /> +5p
            </button>
            <button className="btn btn-sm" onClick={() => handleJumpMinutes(30)} disabled={bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND"}>
              <FastForward size={13} /> +30p
            </button>
            <button className="btn btn-sm" onClick={() => handleJumpMinutes(60)} disabled={bookingStatus === "CONFIRMED" || bookingStatus === "CANCELLED_AUTO_REFUND"}>
              <FastForward size={13} /> +1h
            </button>

            <button
              className={`btn ${autoBot ? "btn-green" : ""}`}
              onClick={() => setAutoBot((v) => !v)}
              title="Tự động giả lập các máy bảo mẫu bấm Nhận / Từ chối / Nhận Đơn B"
            >
              <Bot size={15} />
              Auto-Bot: {autoBot ? "BẬT" : "TẮT"}
            </button>
          </div>

          {/* Device count selector 20-100 */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              Số máy: <strong className="tabular">{deviceCount}</strong>
            </span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={deviceCount}
              onChange={(e) => {
                const n = Number(e.target.value);
                const p = SIM_PRESETS.find((x) => x.id === presetId) ?? SIM_PRESETS[0];
                loadScenario(p, n);
              }}
              style={{ width: 110, accentColor: "var(--brand)" }}
            />
            {[20, 50, 100].map((n) => (
              <button
                key={n}
                className={`btn btn-sm ${deviceCount === n ? "btn-brand" : ""}`}
                onClick={() => {
                  const p = SIM_PRESETS.find((x) => x.id === presetId) ?? SIM_PRESETS[0];
                  loadScenario(p, n);
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Clock & Window Info */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
            marginTop: 12,
            paddingTop: 12,
            borderTop: "1px solid var(--border)",
            fontSize: 12.5,
          }}
        >
          <span className="pill pill-neutral tabular">
            <Clock size={13} /> Giờ VN: <strong>{formatVnClock(simNowMs)}</strong>
          </span>
          <span className="pill pill-neutral tabular">
            Giờ vào ca: <strong>{formatVnClock(shiftStartMs)}</strong>
          </span>
          <span className="pill pill-neutral tabular">
            Dừng đẩy: <strong>{formatVnClock(deadlines.stopPushAtMs)}</strong>
          </span>
          {deadlines.mode === "BROADCAST_NIGHT" ? (
            <span className="pill pill-indigo">
              <Moon size={13} /> Ban đêm · Broadcast đồng loạt (22:31–05:59)
            </span>
          ) : deadlines.mode === "SEQUENTIAL_DAY" ? (
            <span className="pill pill-amber">
              <Sun size={13} /> Ban ngày · Tuần tự 1-by-1 (06:00–22:30)
            </span>
          ) : (
            <span className="pill pill-red">Đã dừng đẩy mới</span>
          )}
          <span className="pill pill-blue">Không khóa Filter · Ưu tiên Đơn B trực tiếp</span>
          {bookingStatus === "CONFIRMED" && <span className="pill pill-green">✓ ĐÃ CHỐT BẢO MẪU</span>}
          {bookingStatus === "CANCELLED_AUTO_REFUND" && <span className="pill pill-red">✕ TỰ HỦY & HOÀN TIỀN 100%</span>}
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-row">
        <div className="kpi-box">
          <div className="kpi-label">Đang đổ chuông</div>
          <div className="kpi-val tabular" style={{ color: "var(--brand)" }}>{counts.pending}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">BM đã nhận (Chờ PH)</div>
          <div className="kpi-val tabular" style={{ color: "var(--green)" }}>{counts.accepted}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Đang chờ lượt</div>
          <div className="kpi-val tabular">{counts.queued}</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Từ chối / Hết hạn</div>
          <div className="kpi-val tabular" style={{ color: "var(--text-secondary)" }}>
            {counts.rejected} / {counts.expired}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-label">Nhận Đơn B (Cướp lịch)</div>
          <div className="kpi-val tabular" style={{ color: "var(--amber)" }}>{counts.directB}</div>
        </div>
      </div>

      {/* 6 Tiers Strip */}
      <div className="tier-grid">
        {TIER_SPECS.map((spec) => {
          const inTier = devices.filter((d) => d.tier === spec.tier);
          const ringing = inTier.filter((d) => d.status === "PENDING").length;
          const acc = inTier.filter((d) => d.status === "ACCEPTED").length;
          const waitSec = inTier[0]?.allocatedSeconds ?? 0;
          return (
            <button
              key={spec.tier}
              className={`tier-card ${ringing > 0 ? "active" : ""}`}
              style={{
                textAlign: "left",
                borderWidth: tierFilter === spec.tier ? 2 : 1,
                borderColor: tierFilter === spec.tier ? "var(--brand)" : undefined,
              }}
              onClick={() => setTierFilter((cur) => (cur === spec.tier ? 0 : spec.tier))}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginBottom: 4 }}>
                <span>{spec.code} · {spec.shortLabel}</span>
                <span className="tabular">{inTier.length}</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)" }} className="tabular">
                {spec.numerator}Y/18X · {Math.round(waitSec / 60)}p/BM
              </div>
              <div style={{ fontSize: 11, marginTop: 4, display: "flex", gap: 6 }} className="tabular">
                {ringing > 0 && <span style={{ color: "var(--brand)", fontWeight: 700 }}>● {ringing} chuông</span>}
                {acc > 0 && <span style={{ color: "var(--green)", fontWeight: 700 }}>✓ {acc} nhận</span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: 20-100 Device Grid + Parent & Log Sidebar */}
      <div className="workspace-grid">
        <div className="card">
          <div className="card-title" style={{ flexWrap: "wrap" }}>
            <span>Lưới Máy Bảo Mẫu ({filteredDevices.length}/{devices.length} máy)</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(
                [
                  ["ALL", "Tất cả"],
                  ["PENDING", `Đang chuông (${counts.pending})`],
                  ["ACCEPTED", `Đã nhận (${counts.accepted})`],
                  ["QUEUED", `Chờ lượt (${counts.queued})`],
                  ["DONE", "Đã xong/Loại"],
                ] as [StatusFilter, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  className={`btn btn-sm ${statusFilter === k ? "btn-brand" : ""}`}
                  onClick={() => setStatusFilter(k)}
                >
                  {lbl}
                </button>
              ))}
              {tierFilter > 0 && (
                <button className="btn btn-sm btn-amber" onClick={() => setTierFilter(0)}>
                  Bỏ lọc TH{tierFilter}
                </button>
              )}
            </div>
          </div>

          <div className="device-grid">
            {filteredDevices.map((d) => {
              const remainSec =
                d.status === "PENDING" && d.deadlineAtMs !== null
                  ? Math.max(0, Math.ceil((d.deadlineAtMs - simNowMs) / 1000))
                  : 0;
              const pct =
                d.status === "PENDING" && d.offeredAtMs !== null && d.deadlineAtMs !== null
                  ? Math.max(0, Math.min(100, ((d.deadlineAtMs - simNowMs) / Math.max(1, d.deadlineAtMs - d.offeredAtMs)) * 100))
                  : 0;

              return (
                <div key={d.id} className={`device-card status-${d.status}`}>
                  <div className="device-head">
                    <div>
                      <div className="device-name">
                        <span className="tabular" style={{ color: "var(--text-muted)", marginRight: 4 }}>
                          #{d.position}
                        </span>
                        {d.fullName}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }} className="tabular">
                        {d.wardName} · {d.distanceKm}km
                      </div>
                    </div>
                    <span className={`pill ${d.status === "PENDING" ? "pill-brand" : d.status === "ACCEPTED" ? "pill-green" : d.status === "TAKEN_DIRECT_B" ? "pill-amber" : "pill-neutral"}`}>
                      TH{d.tier}
                    </span>
                  </div>

                  <div className="device-meta tabular">
                    <span>{formatVnd(d.totalAmount)}</span>
                    <span style={{ color: d.diffAmount > 0 ? "var(--amber)" : d.diffAmount < 0 ? "var(--green)" : "var(--text-muted)" }}>
                      {d.diffAmount === 0 ? "Bằng giá" : d.diffAmount > 0 ? `+${formatVnd(d.diffAmount)}` : formatVnd(d.diffAmount)}
                    </span>
                    <span>★ {d.rating}</span>
                  </div>

                  {d.status === "PENDING" && (
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 700, color: "var(--brand)", marginBottom: 4 }} className="tabular">
                        <span>Đang đổ chuông</span>
                        <span>{formatCountdown(remainSec)}</span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}

                  {d.status !== "PENDING" && (
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-secondary)" }}>
                      {d.status === "QUEUED" && `Chờ lượt (${Math.round(d.allocatedSeconds / 60)}p)`}
                      {d.status === "ACCEPTED" && (confirmedDeviceId === d.id ? "✓ ĐÃ ĐƯỢC PH CHỐT" : "✓ Đã bấm nhận · Chờ PH chốt")}
                      {d.status === "REJECTED" && "Đã từ chối"}
                      {d.status === "EXPIRED" && "Hết hạn không phản hồi"}
                      {d.status === "TAKEN_DIRECT_B" && "⚡ Đã nhận Đơn B trực tiếp"}
                      {d.status === "CANCELLED" && "Đã hủy offer"}
                    </div>
                  )}

                  {(d.status === "PENDING" || d.status === "ACCEPTED") &&
                    bookingStatus !== "CONFIRMED" &&
                    bookingStatus !== "CANCELLED_AUTO_REFUND" && (
                      <div className="device-actions">
                        {d.status === "PENDING" && (
                          <>
                            <button className="btn btn-sm btn-green" onClick={() => handleDeviceAction(d.id, "ACCEPT")}>
                              <Check size={12} /> Nhận
                            </button>
                            <button className="btn btn-sm btn-red" onClick={() => handleDeviceAction(d.id, "REJECT")}>
                              <X size={12} /> Từ chối
                            </button>
                          </>
                        )}
                        <button
                          className="btn btn-sm btn-amber"
                          title="Giả lập BM nhận Đơn B trực tiếp từ bộ lọc (Rule 4)"
                          onClick={() => handleDeviceAction(d.id, "DIRECT_B")}
                        >
                          <Zap size={12} /> Đơn B
                        </button>
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sidebar: Parent Confirmation + Event Log */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <div className="card-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <UserCheck size={16} color="var(--brand)" /> Màn Hình Phụ Huynh
              </span>
              <span className="pill pill-green tabular">{acceptedDevices.length} ứng viên</span>
            </div>

            {acceptedDevices.length === 0 ? (
              <div style={{ fontSize: 12.5, color: "var(--text-muted)", padding: "8px 0" }}>
                Chưa có bảo mẫu nào bấm Nhận đơn. Khi bảo mẫu bấm <strong>Nhận</strong>, ứng viên sẽ hiện tại đây để Phụ huynh chốt (PH ✓).
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {acceptedDevices.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      border: "1px solid var(--green-border)",
                      background: "var(--green-soft)",
                      borderRadius: 10,
                      padding: 10,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>
                        #{d.position} {d.fullName}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }} className="tabular">
                        TH{d.tier} · {formatVnd(d.totalAmount)} ({d.diffAmount === 0 ? "=" : d.diffAmount > 0 ? `+${formatVnd(d.diffAmount)}` : formatVnd(d.diffAmount)})
                      </div>
                    </div>
                    {bookingStatus === "CONFIRMED" ? (
                      <span className="pill pill-green">Đã chốt</span>
                    ) : (
                      <button className="btn btn-sm btn-brand" onClick={() => handleParentConfirm(d.id)}>
                        PH Chốt ✓
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ShieldAlert size={15} /> Nhật Ký Sự Kiện
              </span>
              <span className="pill pill-neutral tabular">{logs.length}</span>
            </div>
            <div className="log-list">
              {logs.map((l) => (
                <div key={l.id} className="log-item">
                  <span className="log-time tabular">{formatVnClock(l.simTimeMs).split(" · ")[0]}</span>
                  <span
                    style={{
                      color:
                        l.kind === "success"
                          ? "var(--green)"
                          : l.kind === "danger"
                          ? "var(--red)"
                          : l.kind === "warn"
                          ? "var(--amber)"
                          : "var(--text-primary)",
                      fontWeight: l.kind === "info" ? 500 : 600,
                    }}
                  >
                    {l.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

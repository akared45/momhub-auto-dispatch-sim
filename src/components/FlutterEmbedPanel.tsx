import { useEffect, useRef, useState } from "react";
import {
  Clock,
  ExternalLink,
  FastForward,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  TimerOff,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

interface PhoneSlot {
  id: string;
  short: string;
  label: string;
  role: "parent" | "provider";
  host: string;
  roleHint: string;
}

interface DispatchScenario {
  id: string;
  label: string;
  desc: string;
  tag: string;
}

interface LogLine {
  id: number;
  time: string;
  text: string;
  ok: boolean;
}

const SCENARIOS: DispatchScenario[] = [
  {
    id: "day_all_6_tiers",
    label: "Đủ 6 tầng (TH1 → TH6)",
    desc: "BM #1/#4/#7 cùng phường (bằng · rẻ · đắt) · các BM còn lại lân cận ≤ 5km",
    tag: "Ban ngày",
  },
  {
    id: "day_same_ward",
    label: "Cùng phường 9 BM (TH1 → TH3)",
    desc: "3 bằng giá (0đ) · 3 rẻ hơn (hoàn 44k) · 3 đắt hơn (bù 66k QR)",
    tag: "Ban ngày",
  },
  {
    id: "night_broadcast",
    label: "Ban đêm 23:00 · Đẩy đồng loạt",
    desc: "Giả lập 23:00 → chuông reo cùng lúc trên cả 9 máy bảo mẫu",
    tag: "Broadcast",
  },
  {
    id: "urgent_short_y",
    label: "Ca gấp · còn 95 phút",
    desc: "Sát giờ vào ca, quỹ thời gian mỗi cô được chia ngắn lại",
    tag: "Ca gấp",
  },
  {
    id: "stop_push",
    label: "Sát giờ · Ngừng đẩy (45 phút)",
    desc: "Trong 60 phút trước ca, hệ thống dừng không đẩy thêm cô mới",
    tag: "Dừng đẩy",
  },
  {
    id: "exhausted_last_one",
    label: "Hết ứng viên · còn BM #9",
    desc: "8/9 cô đã từ chối, bấm Từ chối ở BM #9 để xem luồng hết người",
    tag: "Hết người",
  },
  {
    id: "multi_booking_conflict",
    label: "2 đơn song song · Trùng lịch",
    desc: "BKLOC153404 + BKLOC200002 cùng giờ, kiểm tra chặn trùng lịch",
    tag: "2 đơn",
  },
  {
    id: "compare_demo",
    label: "Demo · So sánh 2 cô (lịch linh hoạt)",
    desc: "Tự cho 3 cô nhận ca (bằng giá · rẻ hơn · đắt hơn), rồi bấm “So sánh” ở máy Phụ huynh",
    tag: "So sánh",
  },
];

const SLOTS: PhoneSlot[] = [
  {
    id: "parent-1",
    short: "PH",
    label: "Phụ huynh",
    role: "parent",
    host: "127.0.0.1",
    roleHint: "lev65794@gmail.com · Đặt đơn / Chốt BM / QR",
  },
  { id: "provider-1", short: "#1", label: "Minh Anh", role: "provider", host: "127.0.0.2", roleHint: "80k/h · Bằng giá (0đ)" },
  { id: "provider-2", short: "#2", label: "Thu Hà", role: "provider", host: "127.0.0.3", roleHint: "80k/h · Bằng giá (0đ)" },
  { id: "provider-3", short: "#3", label: "Ngọc Mai", role: "provider", host: "127.0.0.4", roleHint: "80k/h · Bằng giá (0đ)" },
  { id: "provider-4", short: "#4", label: "Khánh Linh", role: "provider", host: "127.0.0.5", roleHint: "70k/h · Rẻ hơn (hoàn 44k)" },
  { id: "provider-5", short: "#5", label: "Thảo Vy", role: "provider", host: "127.0.0.6", roleHint: "70k/h · Rẻ hơn (hoàn 44k)" },
  { id: "provider-6", short: "#6", label: "Bảo Ngọc", role: "provider", host: "127.0.0.7", roleHint: "70k/h · Rẻ hơn (hoàn 44k)" },
  { id: "provider-7", short: "#7", label: "Phương Thảo", role: "provider", host: "127.0.0.8", roleHint: "95k/h · Đắt hơn (+66k QR)" },
  { id: "provider-8", short: "#8", label: "Quỳnh Anh", role: "provider", host: "127.0.0.9", roleHint: "95k/h · Đắt hơn (+66k QR)" },
  { id: "provider-9", short: "#9", label: "Hải Yến", role: "provider", host: "127.0.0.10", roleHint: "95k/h · Đắt hơn (+66k QR)" },
];

const COLS = [3, 4, 5, 6] as const;
const WALLET_TOPUPS = [
  { label: "+100.000đ", amount: 100000 },
  { label: "+500.000đ", amount: 500000 },
  { label: "+2.000.000đ", amount: 2000000 },
] as const;
const GRID_GAP = 14;
const PHONE_PAD = 12;
const FRAME_BORDER = 3;

const LOGICAL_W = 360;
const LOGICAL_H = 720;

function scenarioIcon(id: string) {
  if (id === "night_broadcast") return <Moon size={16} />;
  if (id === "urgent_short_y") return <Clock size={16} />;
  if (id === "stop_push") return <TimerOff size={16} />;
  if (id === "exhausted_last_one") return <ShieldAlert size={16} />;
  if (id === "multi_booking_conflict") return <Users size={16} />;
  if (id === "compare_demo") return <Users size={16} />;
  return <Sparkles size={16} />;
}

function nowTime() {
  return new Date().toLocaleTimeString("vi-VN", { hour12: false });
}

export function FlutterEmbedPanel() {
  // Mặc định bật 4 máy tiêu biểu (PH + #1 bằng giá + #4 rẻ hơn + #7 đắt hơn) để 1 domain chạy cực mượt;
  // có thể bấm "Bật đủ 10 máy" ở mục 4 khi cần test toàn bộ.
  const [activeSlots, setActiveSlots] = useState<string[]>([
    "parent-1",
    "provider-1",
    "provider-4",
    "provider-7",
  ]);
  const [beLabel, setBeLabel] = useState<string>("Supabase BE");
  const [reloadKeys, setReloadKeys] = useState<Record<string, number>>({});
  const [cols, setCols] = useState<(typeof COLS)[number]>(4);
  const [sideOpen, setSideOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 860 : false
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSlotId, setMobileSlotId] = useState<string>("parent-1");
  const [mainW, setMainW] = useState(1000);
  const mainRef = useRef<HTMLDivElement>(null);
  const [activeScenario, setActiveScenario] = useState<string>("day_all_6_tiers");
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [wallet, setWallet] = useState<number | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);

  const fmtVnd = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;

  const loadWallet = async () => {
    try {
      const res = await fetch(`/api/parent-wallet`);
      const json = await res.json();
      if (json.ok) setWallet(Number(json.data.available_balance ?? json.data.balance ?? 0));
    } catch {
      /* server chưa sẵn sàng */
    }
  };

  const changeWallet = async (mode: "add" | "set", amount: number, label: string) => {
    setWalletBusy(true);
    try {
      const res = await fetch(`/api/parent-wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, amount }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      const bal = Number(json.data.available_balance ?? json.data.balance ?? 0);
      setWallet(bal);
      pushLog(`Ví Momhub PH ${label} → số dư ${fmtVnd(bal)}`, true);
    } catch (e) {
      pushLog(`Ví Momhub lỗi: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally {
      setWalletBusy(false);
    }
  };

  useEffect(() => {
    loadWallet();
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        if (j?.env && j?.supabase_url) {
          setBeLabel(`${j.env === "staging" ? "Staging" : "Local"} · ${String(j.supabase_url).replace(/^https?:\/\//, "")}`);
        }
      })
      .catch(() => {});
    const t = window.setInterval(loadWallet, 4000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 860);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const update = () => setMainW(Math.max(300, el.clientWidth - 44));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mỗi hàng đúng `cols` máy: tự co giãn khung điện thoại cho vừa đều cột.
  const colW = (mainW - GRID_GAP * (cols - 1)) / cols;
  const frameW = Math.max(120, Math.floor(colW - PHONE_PAD * 2));
  const scale = Math.min(1, Math.max(0.3, (frameW - FRAME_BORDER * 2) / LOGICAL_W));
  const frameH = Math.round(LOGICAL_H * scale) + FRAME_BORDER * 2;
  const compactHead = frameW < 240;

  const pushLog = (text: string, ok: boolean) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), time: nowTime(), text, ok }, ...prev].slice(0, 8));
  };

  const summarize = (data: Record<string, unknown>, prefix: string) => {
    const d = (data?.primary as Record<string, unknown>) || data;
    const mode = String(d?.dispatch_mode ?? "");
    const group = String(d?.group_label ?? d?.short_label ?? "");
    const offered = d?.offered_provider as Record<string, unknown> | undefined;
    const offeredCount = Number(d?.offered_count ?? 0);
    const allocMin = d?.allocated_minutes != null ? `${d.allocated_minutes}p` : "";
    const reason = String(d?.reason ?? d?.message ?? "");

    if (offered?.full_name) {
      return `${prefix} → ${group} · đang đổ chuông ${offered.full_name}${allocMin ? ` (hạn ${allocMin})` : ""}`;
    }
    if (offeredCount > 0) {
      return `${prefix} → [${mode}] bắn đồng loạt ${offeredCount} bảo mẫu`;
    }
    if (reason) {
      return `${prefix} → [${mode || "BE"}] ${reason}`;
    }
    return `${prefix} → xong`;
  };

  const call = async (path: string, body: Record<string, unknown> | null, label: string) => {
    setBusy(true);
    try {
      const res = await fetch(`${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      pushLog(summarize(json.data ?? {}, label), true);
    } catch (e) {
      pushLog(`${label} lỗi: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally {
      setBusy(false);
    }
  };

  const runScenario = (id: string) => {
    setActiveScenario(id);
    const meta = SCENARIOS.find((s) => s.id === id);
    return call("/api/scenario", { scenario: id }, meta?.label ?? id);
  };

  const runAction = (action: string, label: string) =>
    call("/api/dispatch-action", { action }, label);

  const toggleSlot = (id: string) =>
    setActiveSlots((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const reloadSlot = (id: string) =>
    setReloadKeys((prev) => ({ ...prev, [id]: (prev[id] ?? 1) + 1 }));

  const reloadAll = () =>
    setReloadKeys((prev) => {
      const next = { ...prev };
      for (const s of SLOTS) next[s.id] = (next[s.id] ?? 1) + 1;
      return next;
    });

  const currentScenario = SCENARIOS.find((s) => s.id === activeScenario);
  const visibleSlots = SLOTS.filter((s) => activeSlots.includes(s.id));
  const displayedSlots = isMobile
    ? [
        visibleSlots.find((s) => s.id === mobileSlotId) ||
          visibleSlots[0] ||
          SLOTS[0],
      ]
    : visibleSlots;
  const effectiveCols = isMobile ? 1 : cols;
  const mobileMaxByHeight =
    typeof window !== "undefined"
      ? Math.floor((window.innerHeight - 240) * (LOGICAL_W / LOGICAL_H))
      : 260;
  const effectiveFrameW = isMobile
    ? Math.max(200, Math.min(265, Math.floor(mainW - 40), mobileMaxByHeight))
    : frameW;
  const effectiveScale = effectiveFrameW / LOGICAL_W;
  const effectiveFrameH = Math.round(LOGICAL_H * effectiveScale);

  return (
    <div
      className={`cp-shell ${!isMobile && !sideOpen ? "side-hidden" : ""} ${
        isMobile ? "is-mobile" : ""
      }`}
    >
      {isMobile && mobileDrawerOpen && (
        <div
          className="cp-drawer-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}
      <aside className={`cp-side ${isMobile && mobileDrawerOpen ? "open" : ""}`}>
        {isMobile && (
          <div className="cp-drawer-head">
            <strong>Bảng điều khiển</strong>
            <button
              className="cp-chip-btn"
              onClick={() => setMobileDrawerOpen(false)}
            >
              Đóng ✕
            </button>
          </div>
        )}
        <div className="cp-brand">
          <div className="brand-badge">MH</div>
          <div>
            <div className="cp-brand-title">Auto-Dispatch · Flutter thật</div>
            <div className="cp-brand-sub">
              <span className="cp-dot" /> <code>{beLabel}</code>
            </div>
          </div>
        </div>

        <section className="cp-section">
          <h2 className="cp-h">
            <span className="cp-step">1</span> Chọn kịch bản
          </h2>
          <div className="cp-scn-list">
            {SCENARIOS.map((sc, i) => (
              <button
                key={sc.id}
                className={`cp-scn ${activeScenario === sc.id ? "active" : ""}`}
                disabled={busy}
                onClick={() => runScenario(sc.id)}
              >
                <span className="cp-scn-num">{i + 1}</span>
                <span className="cp-scn-body">
                  <span className="cp-scn-title">
                    {scenarioIcon(sc.id)} {sc.label}
                  </span>
                  <span className="cp-scn-desc">{sc.desc}</span>
                </span>
                <span className="cp-scn-tag">{sc.tag}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="cp-section">
          <h2 className="cp-h">
            <span className="cp-step">2</span> Điều khiển đơn
          </h2>
          <button
            className="cp-btn cp-btn-primary"
            disabled={busy}
            onClick={() => runScenario(activeScenario)}
          >
            <RotateCcw size={18} />
            <span>
              Reset đơn từ đầu
              <small>Chạy lại “{currentScenario?.label}”</small>
            </span>
          </button>
          <div className="cp-btn-grid">
            <button
              className="cp-btn"
              disabled={busy}
              onClick={() => runAction("advance_next", "Timeout → Cô kế")}
            >
              <FastForward size={18} />
              <span>
                Hết giờ → Cô kế
                <small>Cô đang reo bị bỏ qua</small>
              </span>
            </button>
            <button
              className="cp-btn"
              disabled={busy}
              onClick={() => runAction("tick", "Cron tick")}
            >
              <Zap size={18} />
              <span>
                Chạy Cron tick
                <small>Quét toàn bộ đơn</small>
              </span>
            </button>
            <button
              className="cp-btn"
              disabled={busy}
              onClick={() => runAction("pause", "Tạm dừng")}
            >
              <Pause size={18} />
              <span>
                Tạm dừng
                <small>Dừng điều phối</small>
              </span>
            </button>
            <button
              className="cp-btn"
              disabled={busy}
              onClick={() => runAction("resume", "Tiếp tục")}
            >
              <Play size={18} />
              <span>
                Tiếp tục
                <small>Chạy lại điều phối</small>
              </span>
            </button>
          </div>

          <div className="cp-log" aria-live="polite">
            <div className="cp-log-head">
              Kết quả từ Backend {busy && <span className="cp-spin" />}
            </div>
            {logs.length === 0 ? (
              <div className="cp-log-empty">Chọn một kịch bản hoặc thao tác để xem kết quả tại đây.</div>
            ) : (
              logs.map((l, idx) => (
                <div key={l.id} className={`cp-log-line ${l.ok ? "ok" : "err"} ${idx === 0 ? "latest" : ""}`}>
                  <span className="cp-log-time">{l.time}</span>
                  {l.text}
                </div>
              ))
            )}
          </div>
        </section>

        <section className="cp-section">
          <h2 className="cp-h">
            <span className="cp-step">3</span> Ví Momhub của Phụ huynh
          </h2>
          <div className="cp-wallet">
            <div className="cp-wallet-bal">
              <Wallet size={20} />
              <div>
                <small>Số dư khả dụng</small>
                <strong>{wallet == null ? "—" : fmtVnd(wallet)}</strong>
              </div>
            </div>
            <div className="cp-wallet-actions">
              {WALLET_TOPUPS.map((t) => (
                <button
                  key={t.amount}
                  className="cp-chip-btn"
                  disabled={walletBusy}
                  onClick={() => changeWallet("add", t.amount, `nạp ${t.label.slice(1)}`)}
                >
                  {t.label}
                </button>
              ))}
              <button
                className="cp-chip-btn cp-chip-danger"
                disabled={walletBusy}
                onClick={() => changeWallet("set", 0, "đặt về 0đ")}
              >
                Đặt về 0đ
              </button>
            </div>
            <div className="cp-wallet-note">
              Nạp tiền để thử chọn <b>Số dư ví Momhub</b> khi trả phần chênh lệch; để về 0đ để thử trường hợp ví không đủ (phải quét QR). Tiền hoàn khi chọn cô rẻ hơn cũng cộng vào đây.
            </div>
          </div>
        </section>

        <section className="cp-section">
          <h2 className="cp-h">
            <span className="cp-step">4</span> Màn hình hiển thị
          </h2>
          <div className="cp-seg cp-seg-4" role="radiogroup" aria-label="Số máy mỗi hàng">
            {COLS.map((n) => (
              <button
                key={n}
                role="radio"
                aria-checked={cols === n}
                className={cols === n ? "active" : ""}
                onClick={() => setCols(n)}
              >
                {n}
                <small>máy/hàng</small>
              </button>
            ))}
          </div>
          <div className="cp-quick">
            <button className="cp-chip-btn" onClick={() => setActiveSlots(SLOTS.map((s) => s.id))}>
              Bật đủ 10 máy
            </button>
            <button
              className="cp-chip-btn"
              onClick={() => setActiveSlots(["parent-1", "provider-1", "provider-4", "provider-7"])}
            >
              PH + 3 BM
            </button>
            <button className="cp-chip-btn" onClick={() => setActiveSlots(["parent-1"])}>
              Chỉ Phụ huynh
            </button>
          </div>
          <div className="cp-slot-grid">
            {SLOTS.map((slot) => {
              const on = activeSlots.includes(slot.id);
              return (
                <button
                  key={slot.id}
                  className={`cp-slot ${on ? "on" : ""} ${slot.role}`}
                  onClick={() => toggleSlot(slot.id)}
                  aria-pressed={on}
                >
                  <span className="cp-slot-badge">{slot.short}</span>
                  <span className="cp-slot-name">{slot.label}</span>
                </button>
              );
            })}
          </div>
          <button className="cp-btn cp-btn-ghost" onClick={reloadAll}>
            <RefreshCw size={16} />
            <span>Tải lại tất cả máy</span>
          </button>
        </section>
      </aside>

      <main className="cp-main" ref={mainRef}>
        <div className="cp-main-bar">
          <div className="cp-main-title">
            <Smartphone size={18} color="var(--brand)" />
            <strong>{currentScenario?.label}</strong>
            <span className="cp-main-count">{visibleSlots.length}/10 máy</span>
            {isMobile ? (
              <button
                className="cp-chip-btn cp-toggle-side cp-mobile-ctrl-btn"
                onClick={() => setMobileDrawerOpen(true)}
              >
                ⚙ Điều khiển
              </button>
            ) : (
              <button className="cp-chip-btn cp-toggle-side" onClick={() => setSideOpen((v) => !v)}>
                {sideOpen ? "Ẩn bảng điều khiển ←" : "Hiện bảng điều khiển →"}
              </button>
            )}
          </div>
          <div className="cp-main-hint">{currentScenario?.desc}</div>
          {isMobile && (
            <div className="cp-mobile-tabs" role="tablist" aria-label="Chọn máy đang xem">
              {visibleSlots.map((s) => {
                const active = (displayedSlots[0]?.id ?? "") === s.id;
                return (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={active}
                    className={`cp-mobile-tab ${s.role} ${active ? "active" : ""}`}
                    onClick={() => setMobileSlotId(s.id)}
                  >
                    <span>{s.short}</span>
                    <strong>{s.label}</strong>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="cp-phone-grid"
          style={{ gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))` }}
        >
          {displayedSlots.map((slot) => {
            const slotIdx = SLOTS.findIndex((s) => s.id === slot.id);
            const rKey = reloadKeys[slot.id] ?? 1;
            const url = `/flutter/?slot=${slotIdx}&r=${rKey}`;
            return (
              <div key={slot.id} className={`cp-phone ${slot.role}`}>
                <div className={`cp-phone-head ${compactHead ? "compact" : ""}`}>
                  {!compactHead && <span className="cp-phone-badge">{slot.short}</span>}
                  <div className="cp-phone-titles">
                    <div className="cp-phone-name">
                      {compactHead ? `${slot.short} ${slot.label}` : slot.label}
                    </div>
                    {!compactHead && <div className="cp-phone-hint">{slot.roleHint}</div>}
                  </div>
                  <div className="cp-phone-tools">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="cp-icon-btn"
                      title="Mở tab riêng (xem full màn hình)"
                      aria-label={`Mở ${slot.label} ở tab riêng`}
                    >
                      <ExternalLink size={16} />
                    </a>
                    <button
                      className="cp-icon-btn"
                      onClick={() => reloadSlot(slot.id)}
                      title="Tải lại máy này"
                      aria-label={`Tải lại ${slot.label}`}
                    >
                      <RefreshCw size={16} />
                    </button>
                  </div>
                </div>
                <div className="cp-bezel">
                  <div className="cp-island" aria-hidden="true" />
                  <div
                    className="cp-frame"
                    style={{ width: effectiveFrameW, height: effectiveFrameH }}
                  >
                    <iframe
                      key={`${slot.id}-${rKey}`}
                      src={url}
                      title={slot.label}
                      loading="lazy"
                      style={{
                        width: LOGICAL_W,
                        height: LOGICAL_H,
                        transform: `scale(${effectiveScale})`,
                      }}
                      allow="clipboard-read; clipboard-write"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {isMobile && (
          <div className="cp-mobile-dock">
            <button
              className="cp-btn cp-btn-primary"
              disabled={busy}
              onClick={() => runScenario(activeScenario)}
            >
              <RotateCcw size={15} />
              <span>Reset đơn</span>
            </button>
            <button
              className="cp-btn cp-btn-ghost"
              disabled={busy}
              onClick={() => runAction("advance_next", "Hết giờ → Cô kế")}
            >
              <FastForward size={15} />
              <span>Cô kế</span>
            </button>
            <button
              className="cp-btn cp-btn-ghost"
              onClick={() => setMobileDrawerOpen(true)}
            >
              <span>Kịch bản</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Database,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { formatVnd } from "../engine/dispatchStrategy";

const PROD_REF = "pxjwwzrmoirnwyetjggo";
const LOCAL_URL = "http://127.0.0.1:54321";
const STAGING_URL = "https://tfufxtjemwmawpoxibal.supabase.co";

interface ActiveSummary {
  booking_id: string;
  code: string;
  status: string;
  match_status: string;
  auto_active: boolean;
  paused: boolean;
  total_candidates: number;
  pushed_count: number;
  accepted_count: number;
  rejected_count: number;
  expired_count: number;
}

interface TimelineItem {
  position: number;
  offer_id: string | null;
  provider_id: string;
  full_name: string;
  phone: string | null;
  tier_number: number;
  ward_name: string | null;
  distance_km: number | null;
  price_tier: string;
  total_amount: number;
  diff_amount: number;
  allocated_seconds: number;
  deadline_at: string | null;
  status: string;
}

interface MonitorDetail {
  found: boolean;
  booking_id: string;
  booking_code: string;
  booking_status: string;
  auto_active: boolean;
  paused: boolean;
  exhausted: boolean;
  dispatch_mode?: string;
  timeline: TimelineItem[];
}

export function LiveSupabaseMode() {
  const [baseUrl, setBaseUrl] = useState<string>(() => sessionStorage.getItem("sim_sb_url") || LOCAL_URL);
  const [serviceKey, setServiceKey] = useState<string>(() => sessionStorage.getItem("sim_sb_key") || "");
  const [bookingId, setBookingId] = useState<string>("");
  const [activeList, setActiveList] = useState<ActiveSummary[]>([]);
  const [detail, setDetail] = useState<MonitorDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoPoll, setAutoPoll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isProdBlocked = baseUrl.toLowerCase().includes(PROD_REF);

  const saveCreds = (url: string, key: string) => {
    setBaseUrl(url);
    setServiceKey(key);
    sessionStorage.setItem("sim_sb_url", url);
    sessionStorage.setItem("sim_sb_key", key);
  };

  const callAutoDispatch = useCallback(
    async (payload: Record<string, unknown>) => {
      if (isProdBlocked) {
        throw new Error("Đã chặn kết nối Production (pxjwwzrmoirnwyetjggo) để bảo vệ dữ liệu thật.");
      }
      if (!serviceKey.trim()) {
        throw new Error("Vui lòng nhập Service Role Key của Local Docker hoặc Staging.");
      }
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/functions/v1/auto-dispatch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey.trim()}`,
          apikey: serviceKey.trim(),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error?.message || json?.message || `HTTP ${res.status}`);
      }
      return json?.data ?? json;
    },
    [baseUrl, serviceKey, isProdBlocked]
  );

  const loadActiveList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await callAutoDispatch({ action: "list_active" });
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setActiveList(items);
      setNotice(`Đã tải ${items.length} đơn đang điều phối.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [callAutoDispatch]);

  const loadMonitor = useCallback(
    async (targetBookingId?: string) => {
      const id = (targetBookingId ?? bookingId).trim();
      if (!id) return;
      setError(null);
      try {
        const data = await callAutoDispatch({ action: "monitor", booking_id: id });
        setDetail(data as MonitorDetail);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [bookingId, callAutoDispatch]
  );

  useEffect(() => {
    if (!autoPoll || !bookingId.trim() || !serviceKey.trim() || isProdBlocked) return;
    const t = window.setInterval(() => {
      void loadMonitor();
    }, 2500);
    return () => window.clearInterval(t);
  }, [autoPoll, bookingId, serviceKey, isProdBlocked, loadMonitor]);

  const runAction = async (action: string) => {
    if (!bookingId.trim() && action !== "tick") return;
    setLoading(true);
    setError(null);
    try {
      await callAutoDispatch(action === "tick" ? { action } : { action, booking_id: bookingId.trim() });
      setNotice(`Đã chạy action "${action}" thành công.`);
      await loadMonitor();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  // Simulate babysitter ACCEPT / REJECT directly on booking_offers + reconcile
  const simulateOfferResponse = async (item: TimelineItem, decision: "ACCEPTED" | "REJECTED") => {
    if (!item.offer_id || isProdBlocked) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${baseUrl.replace(/\/$/, "")}/rest/v1/booking_offers?id=eq.${encodeURIComponent(item.offer_id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${serviceKey.trim()}`,
            apikey: serviceKey.trim(),
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            type: decision,
            responded_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!res.ok) {
        throw new Error(`Không thể cập nhật offer (HTTP ${res.status})`);
      }
      await callAutoDispatch({ action: "reconcile", booking_id: bookingId.trim() });
      setNotice(`Đã giả lập #${item.position} ${item.full_name} → ${decision} và reconcile Round.`);
      await loadMonitor();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Connection Card */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Database size={16} color="var(--brand)" /> Kết Nối Supabase Live (Local Docker / Staging)
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button className={`btn btn-sm ${baseUrl === LOCAL_URL ? "btn-brand" : ""}`} onClick={() => saveCreds(LOCAL_URL, serviceKey)}>
              Local Docker (54321)
            </button>
            <button className={`btn btn-sm ${baseUrl === STAGING_URL ? "btn-brand" : ""}`} onClick={() => saveCreds(STAGING_URL, serviceKey)}>
              Staging (tfufxt...)
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr auto", gap: 10, alignItems: "end" }}>
          <div className="field">
            <label>Supabase URL (chặn Production)</label>
            <input className="input" value={baseUrl} onChange={(e) => saveCreds(e.target.value, serviceKey)} placeholder="http://127.0.0.1:54321" />
          </div>
          <div className="field">
            <label>Service Role Key (chỉ lưu sessionStorage cục bộ)</label>
            <input
              className="input"
              type="password"
              value={serviceKey}
              onChange={(e) => saveCreds(baseUrl, e.target.value)}
              placeholder="eyJhbGciOi..."
            />
          </div>
          <div className="field">
            <label>Booking ID (UUID)</label>
            <input
              className="input"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="Chọn từ danh sách hoặc dán UUID..."
            />
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn btn-brand" onClick={loadActiveList} disabled={loading || isProdBlocked}>
              <RefreshCw size={14} /> Quét đơn
            </button>
            <button className="btn" onClick={() => loadMonitor()} disabled={loading || !bookingId.trim() || isProdBlocked}>
              Mở Monitor
            </button>
          </div>
        </div>

        {isProdBlocked && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, background: "var(--red-soft)", color: "var(--red)", fontSize: 12.5, fontWeight: 600 }}>
            <ShieldAlert size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Đã khóa cứng Production ({PROD_REF}) để tránh bắn test vào dữ liệu thật. Hãy dùng Local Docker hoặc Staging.
          </div>
        )}
        {error && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, background: "var(--red-soft)", color: "var(--red)", fontSize: 12.5 }}>
            {error}
          </div>
        )}
        {notice && !error && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, background: "var(--green-soft)", color: "var(--green)", fontSize: 12.5 }}>
            {notice}
          </div>
        )}
      </div>

      {/* Active Dispatches List */}
      {activeList.length > 0 && (
        <div className="card">
          <div className="card-title">Đơn Đang Điều Phối ({activeList.length})</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activeList.map((b) => (
              <button
                key={b.booking_id}
                className={`btn ${bookingId === b.booking_id ? "btn-brand" : ""}`}
                onClick={() => {
                  setBookingId(b.booking_id);
                  void loadMonitor(b.booking_id);
                }}
              >
                <span className="tabular">{b.code}</span>
                <span className="pill pill-neutral tabular">
                  {b.accepted_count} nhận / {b.total_candidates} BM
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Monitor & Device Grid */}
      {detail && (
        <div className="card">
          <div className="card-title" style={{ flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span>Đơn {detail.booking_code}</span>
              <span className="pill pill-brand">{detail.booking_status}</span>
              {detail.dispatch_mode && <span className="pill pill-blue">{detail.dispatch_mode}</span>}
              {detail.paused && <span className="pill pill-amber">PAUSED</span>}
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button className="btn btn-sm btn-brand" onClick={() => runAction("start")} disabled={loading}>
                <Play size={12} /> Start
              </button>
              <button className="btn btn-sm" onClick={() => runAction(detail.paused ? "resume" : "pause")} disabled={loading}>
                <Pause size={12} /> {detail.paused ? "Resume" : "Pause"}
              </button>
              <button className="btn btn-sm" onClick={() => runAction("advance_next")} disabled={loading}>
                <FastForward size={12} /> Đẩy BM kế
              </button>
              <button className="btn btn-sm" onClick={() => runAction("tick")} disabled={loading}>
                Cron Tick
              </button>
              <button className={`btn btn-sm ${autoPoll ? "btn-green" : ""}`} onClick={() => setAutoPoll((v) => !v)}>
                Auto-Poll 2.5s: {autoPoll ? "BẬT" : "TẮT"}
              </button>
            </div>
          </div>

          <div className="device-grid">
            {(detail.timeline ?? []).map((item) => (
              <div key={`${item.provider_id}-${item.position}`} className={`device-card status-${item.status}`}>
                <div className="device-head">
                  <div>
                    <div className="device-name">
                      <span className="tabular" style={{ color: "var(--text-muted)", marginRight: 4 }}>
                        #{item.position}
                      </span>
                      {item.full_name}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }} className="tabular">
                      {item.ward_name ?? "—"} · {item.distance_km != null ? `${item.distance_km}km` : "—"}
                    </div>
                  </div>
                  <span className="pill pill-neutral">TH{item.tier_number}</span>
                </div>

                <div className="device-meta tabular">
                  <span>{formatVnd(item.total_amount)}</span>
                  <span>{item.status}</span>
                </div>

                {item.status === "PENDING" && item.offer_id && (
                  <div className="device-actions">
                    <button
                      className="btn btn-sm btn-green"
                      disabled={loading}
                      onClick={() => simulateOfferResponse(item, "ACCEPTED")}
                    >
                      <Check size={12} /> Giả lập Nhận
                    </button>
                    <button
                      className="btn btn-sm btn-red"
                      disabled={loading}
                      onClick={() => simulateOfferResponse(item, "REJECTED")}
                    >
                      <X size={12} /> Từ chối
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

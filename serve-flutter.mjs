import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const SIM_ENV = (process.env.SIM_ENV || "local").toLowerCase();
const IS_STAGING = SIM_ENV === "staging";
const FLUTTER_ROOT = path.resolve(
  process.env.FLUTTER_ROOT || "c:/Workspace/MomHub-App/MomHub-App/build/web"
);
const SIM_DIST = path.resolve(process.env.SIM_DIST || path.resolve("./dist"));
const PORT = Number(process.env.PORT || 5176);

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  (IS_STAGING ? "https://tfufxtjemwmawpoxibal.supabase.co" : "http://127.0.0.1:54321");
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  (IS_STAGING
    ? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmdWZ4dGplbXdtYXdwb3hpYmFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNjQ0MTEsImV4cCI6MjEwNTc0MDQxMX0.sn5pSan3bhB5C0JaPxeaNhmS4AKLYePnCHPsGYL2O_A"
    : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0");
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_KEY ||
  (IS_STAGING
    ? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmdWZ4dGplbXdtYXdwb3hpYmFsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDE2NDQxMSwiZXhwIjoyMTA1NzQwNDExfQ.cLLFH89K3ZpAn_A7tVX1FioVdZK0pFPxE87M8VFSNnE"
    : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU");
const SUPABASE_STORAGE_KEY = IS_STAGING
  ? "sb-tfufxtjemwmawpoxibal-auth-token"
  : "sb-127-auth-token";

const TEST_BOOKING_ID = IS_STAGING
  ? "579dddc5-e0ad-46fc-afa9-4e50c1965948"
  : "54e2d1cc-4165-4a1a-be13-c7711a7e0518";
const SECOND_BOOKING_ID = "66e2d1cc-4165-4a1a-be13-c7711a7e0599";
const CANCELLED_PROVIDER_ID = IS_STAGING
  ? "d0000000-0000-4000-8000-000000000012"
  : "3b3d2879-53d4-465a-9721-83d37953bd3f";

const WARD_CAU_GIAY = IS_STAGING
  ? "ce7d20b8-e1e5-4d38-9353-f92e9cb7a5f3"
  : "eaf80cfd-d7d3-445a-92a7-8871bc92f290"; // SAME_WARD (0 km)
const WARD_DONG_DA = IS_STAGING
  ? "95c28fed-2672-47ad-83b5-943cf20c3c51"
  : "86e652af-d20a-4f95-ab84-7fb615346ace"; // NEARBY_WARD (~3.9 km)

const SIM_PROVIDERS = IS_STAGING
  ? [
      { idx: 1, id: "c0000000-0000-4000-8100-000000000001", name: "Nguyễn Thị Minh Anh", rate: 80000 },
      { idx: 2, id: "c0000000-0000-4000-8100-000000000002", name: "Trần Thu Hà", rate: 80000 },
      { idx: 3, id: "c0000000-0000-4000-8100-000000000003", name: "Lê Ngọc Mai", rate: 80000 },
      { idx: 4, id: "c0000000-0000-4000-8100-000000000004", name: "Phạm Khánh Linh", rate: 70000 },
      { idx: 5, id: "c0000000-0000-4000-8100-000000000005", name: "Vũ Thảo Vy", rate: 70000 },
      { idx: 6, id: "c0000000-0000-4000-8100-000000000006", name: "Hoàng Bảo Ngọc", rate: 70000 },
      { idx: 7, id: "c0000000-0000-4000-8100-000000000007", name: "Đặng Phương Thảo", rate: 95000 },
      { idx: 8, id: "c0000000-0000-4000-8100-000000000008", name: "Bùi Quỳnh Anh", rate: 95000 },
      { idx: 9, id: "c0000000-0000-4000-8100-000000000009", name: "Đỗ Hải Yến", rate: 95000 },
    ]
  : [
      { idx: 1, id: "f26f5cc2-c7d3-4bca-8cf6-1c807ca59385", name: "Nguyễn Minh Anh", rate: 80000 },
      { idx: 2, id: "9a804984-5e34-40a6-9e7f-bd28adcbdb01", name: "Trần Thu Hà", rate: 80000 },
      { idx: 3, id: "7cf8776c-37b0-42fb-8e0c-223f001d3431", name: "Lê Ngọc Mai", rate: 80000 },
      { idx: 4, id: "e659f26e-bb23-4eb1-a434-d1183f957020", name: "Phạm Khánh Linh", rate: 70000 },
      { idx: 5, id: "8468101a-74d1-4da2-96aa-510189539086", name: "Vũ Thảo Vy", rate: 70000 },
      { idx: 6, id: "bcd642a3-3652-409f-8238-76c684d0b822", name: "Hoàng Bảo Ngọc", rate: 70000 },
      { idx: 7, id: "1f934719-098e-4952-b0ba-559560485fe2", name: "Đặng Phương Thảo", rate: 95000 },
      { idx: 8, id: "5d36fce4-160b-4d00-9f3d-f603d71d309c", name: "Bùi Quỳnh Anh", rate: 95000 },
      { idx: 9, id: "01d58a0f-f027-40c8-a71f-26e3dde963c7", name: "Đỗ Hải Yến", rate: 95000 },
    ];

const svcHeaders = {
  apikey: SUPABASE_SERVICE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
  "Content-Type": "application/json",
};

function formatVnDateAndTime(targetMs) {
  // Shift to UTC+7
  const vn = new Date(targetMs + 7 * 3600 * 1000);
  const yyyy = vn.getUTCFullYear();
  const mm = String(vn.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(vn.getUTCDate()).padStart(2, "0");
  const startMin = vn.getUTCHours() * 60 + vn.getUTCMinutes();
  // Clamp end_time within the same day (<= 23:55) so end_time > start_time constraint always passes
  const endMin = Math.min(startMin + 240, 23 * 60 + 55);
  const safeStartMin = Math.min(startMin, endMin - 30);
  const hh = String(Math.floor(safeStartMin / 60)).padStart(2, "0");
  const mi = String(safeStartMin % 60).padStart(2, "0");
  const ehh = String(Math.floor(endMin / 60)).padStart(2, "0");
  const emi = String(endMin % 60).padStart(2, "0");
  return {
    booking_date: `${yyyy}-${mm}-${dd}`,
    start_time: `${hh}:${mi}:00`,
    end_time: `${ehh}:${emi}:00`,
  };
}

async function setProvidersWards(mode) {
  // mode === "all_6_tiers": #1 (80k), #4 (70k), #7 (95k) in Cau Giay (TH1/TH2/TH3);
  // others (#2,#3,#5,#6,#8,#9) in Dong Da <=5km (TH4/TH5/TH6).
  const sameWardSet = new Set([1, 4, 7]);
  await Promise.all(
    SIM_PROVIDERS.map((p) => {
      const targetWard =
        mode === "all_6_tiers" && !sameWardSet.has(p.idx) ? WARD_DONG_DA : WARD_CAU_GIAY;
      return fetch(`${SUPABASE_URL}/rest/v1/working_wards?provider_id=eq.${p.id}`, {
        method: "PATCH",
        headers: svcHeaders,
        body: JSON.stringify({ ward_id: targetWard }),
      });
    })
  );
}

/**
 * Giữ đơn test đúng như đơn thật đã thanh toán: xoá các khoản đổi cô / chờ thanh toán / hoàn tiền cũ,
 * nhưng PHẢI còn 1 khoản thanh toán gốc `PAID` = số tiền đã giữ. Nếu xoá hết, `booking_held_amount` = 0
 * và Phụ huynh bị đòi chuyển khoản lại toàn bộ ngay cả khi chọn cô bằng giá.
 */
async function resetPaymentsKeepOriginal(bookingId, amount) {
  await fetch(`${SUPABASE_URL}/rest/v1/refunds?booking_id=eq.${bookingId}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
  await fetch(
    `${SUPABASE_URL}/rest/v1/payments?booking_id=eq.${bookingId}&or=(booking_offer_id.not.is.null,status.neq.PAID)`,
    { method: "DELETE", headers: svcHeaders }
  );
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/payments?booking_id=eq.${bookingId}&status=eq.PAID&booking_offer_id=is.null&select=id,amount`,
    { headers: svcHeaders }
  );
  const rows = await res.json().catch(() => []);
  if (Array.isArray(rows) && rows[0]) {
    if (Number(rows[0].amount) !== amount) {
      await fetch(`${SUPABASE_URL}/rest/v1/payments?id=eq.${rows[0].id}`, {
        method: "PATCH",
        headers: svcHeaders,
        body: JSON.stringify({ amount }),
      });
    }
    return;
  }
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/payments`, {
    method: "POST",
    headers: svcHeaders,
    body: JSON.stringify({
      booking_id: bookingId,
      code: `SIMPAID${bookingId.slice(0, 8).toUpperCase()}`,
      amount,
      payment_method: "QR_CODE",
      status: "PAID",
      paid_at: new Date().toISOString(),
    }),
  });
  if (!ins.ok) throw new Error(`Seed original PAID payment failed: ${await ins.text()}`);
}

async function cleanupSecondBooking() {
  await fetch(`${SUPABASE_URL}/rest/v1/payments?booking_id=eq.${SECOND_BOOKING_ID}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
  await fetch(`${SUPABASE_URL}/rest/v1/booking_offers?booking_id=eq.${SECOND_BOOKING_ID}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
  await fetch(`${SUPABASE_URL}/rest/v1/booking_schedules?booking_id=eq.${SECOND_BOOKING_ID}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
  await fetch(`${SUPABASE_URL}/rest/v1/bookings?id=eq.${SECOND_BOOKING_ID}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
}

async function ensureSecondBookingCloned(schedulePatch) {
  await cleanupSecondBooking();
  const [bRes, sRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/bookings?id=eq.${TEST_BOOKING_ID}`, { headers: svcHeaders }),
    fetch(`${SUPABASE_URL}/rest/v1/booking_schedules?booking_id=eq.${TEST_BOOKING_ID}`, {
      headers: svcHeaders,
    }),
  ]);
  const [bRows, sRows] = await Promise.all([bRes.json(), sRes.json()]);
  if (!Array.isArray(bRows) || !bRows[0]) throw new Error("Base test booking not found");

  const baseB = { ...bRows[0] };
  delete baseB.created_at;
  delete baseB.updated_at;
  baseB.id = SECOND_BOOKING_ID;
  baseB.code = "BKLOC200002";
  baseB.status = "SEARCHING_PROVIDER";
  baseB.match_status = "SEARCHING";
  baseB.provider_id = CANCELLED_PROVIDER_ID;

  const insB = await fetch(`${SUPABASE_URL}/rest/v1/bookings`, {
    method: "POST",
    headers: svcHeaders,
    body: JSON.stringify(baseB),
  });
  if (!insB.ok) throw new Error(`Clone booking failed: ${await insB.text()}`);
  await resetPaymentsKeepOriginal(SECOND_BOOKING_ID, 352000);

  if (Array.isArray(sRows) && sRows[0]) {
    const baseS = { ...sRows[0], ...schedulePatch };
    delete baseS.id;
    delete baseS.created_at;
    delete baseS.updated_at;
    baseS.booking_id = SECOND_BOOKING_ID;
    const insS = await fetch(`${SUPABASE_URL}/rest/v1/booking_schedules`, {
      method: "POST",
      headers: svcHeaders,
      body: JSON.stringify(baseS),
    });
    if (!insS.ok) throw new Error(`Clone schedule failed: ${await insS.text()}`);
  }

  await fetch(`${SUPABASE_URL}/rest/v1/booking_offers`, {
    method: "POST",
    headers: svcHeaders,
    body: JSON.stringify({
      booking_id: SECOND_BOOKING_ID,
      provider_id: CANCELLED_PROVIDER_ID,
      source: "ADMIN",
      type: "REJECTED",
      responded_at: new Date().toISOString(),
    }),
  });
}

async function providerAcceptOffer(idx) {
  const p = SIM_PROVIDERS[idx - 1];
  const session = await getSessionForHost(`127.0.0.${idx + 1}`);
  if (!session) return { ok: false, error: "không đăng nhập được" };
  // Cho đúng cô này đổ chuông rồi nhận ca bằng token của chính cô.
  await fetch(`${SUPABASE_URL}/functions/v1/auto-dispatch`, {
    method: "POST",
    headers: svcHeaders,
    body: JSON.stringify({
      action: "offer_provider",
      booking_id: TEST_BOOKING_ID,
      provider_id: p.id,
    }),
  });
  const res = await fetch(`${SUPABASE_URL}/functions/v1/respond-booking-offer`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ booking_id: TEST_BOOKING_ID, action: "ACCEPT" }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    return { ok: false, error: `HTTP ${res.status} ${t.slice(0, 80)}` };
  }
  return { ok: true };
}

async function runScenario(scenarioId = "day_same_ward") {
  await cleanupSecondBooking();
  await setProvidersWards(scenarioId === "day_all_6_tiers" ? "all_6_tiers" : "same_ward");

  // Compute target schedule time
  const nowMs = Date.now();
  let schedulePatch = {
    status: "SCHEDULED",
    booking_date: "2026-12-18",
    start_time: "09:00:00",
    end_time: "13:00:00",
    base_amount: 320000,
    customer_amount: 352000,
    provider_income: 272000,
    platform_amount: 80000,
    coefficient: 1.1,
  };
  let simulateNowIso = undefined;

  if (scenarioId === "urgent_short_y") {
    // 95 minutes from now -> remaining_minutes_y ~ 35m (very short per-BM timer!)
    schedulePatch = {
      ...schedulePatch,
      ...formatVnDateAndTime(nowMs + 95 * 60 * 1000),
    };
  } else if (scenarioId === "stop_push") {
    // 45 minutes from now -> inside 60m stop_push_at window
    schedulePatch = {
      ...schedulePatch,
      ...formatVnDateAndTime(nowMs + 45 * 60 * 1000),
    };
  } else if (scenarioId === "night_broadcast") {
    // Tomorrow 09:00 shift, simulated current time = 23:00 VN tonight -> BROADCAST_NIGHT
    const tomorrow = formatVnDateAndTime(nowMs + 24 * 3600 * 1000);
    const today = formatVnDateAndTime(nowMs);
    schedulePatch = {
      ...schedulePatch,
      booking_date: tomorrow.booking_date,
      start_time: "09:00:00",
      end_time: "13:00:00",
    };
    simulateNowIso = `${today.booking_date}T23:00:00+07:00`;
  } else {
    // Always tomorrow 09:00 VN so it never goes stale in the past
    const tomorrow = formatVnDateAndTime(nowMs + 24 * 3600 * 1000);
    schedulePatch = {
      ...schedulePatch,
      booking_date: tomorrow.booking_date,
      start_time: "09:00:00",
      end_time: "13:00:00",
    };
  }

  // Clean booking #1 state (giữ lại khoản thanh toán gốc 352.000đ đã PAID)
  await resetPaymentsKeepOriginal(TEST_BOOKING_ID, 352000);
  await fetch(`${SUPABASE_URL}/rest/v1/booking_offers?booking_id=eq.${TEST_BOOKING_ID}`, {
    method: "DELETE",
    headers: svcHeaders,
  });
  await fetch(`${SUPABASE_URL}/rest/v1/bookings?id=eq.${TEST_BOOKING_ID}`, {
    method: "PATCH",
    headers: svcHeaders,
    body: JSON.stringify({
      status: "SEARCHING_PROVIDER",
      match_status: "SEARCHING",
      provider_id: CANCELLED_PROVIDER_ID,
      ward_id: WARD_CAU_GIAY,
      base_amount: 320000,
      total_amount: 352000,
      provider_income: 272000,
      platform_fee: 80000,
      updated_at: new Date().toISOString(),
    }),
  });
  await fetch(`${SUPABASE_URL}/rest/v1/booking_schedules?booking_id=eq.${TEST_BOOKING_ID}`, {
    method: "PATCH",
    headers: svcHeaders,
    body: JSON.stringify(schedulePatch),
  });

  // Seed cancelled original provider offer (triggers reassignment flow)
  const initialOffers = [
    {
      booking_id: TEST_BOOKING_ID,
      provider_id: CANCELLED_PROVIDER_ID,
      source: "ADMIN",
      type: "REJECTED",
      responded_at: new Date().toISOString(),
    },
  ];

  // For exhausted_last_one: pre-reject first 8 sim providers so only BM #9 remains!
  if (scenarioId === "exhausted_last_one") {
    for (const p of SIM_PROVIDERS.slice(0, 8)) {
      initialOffers.push({
        booking_id: TEST_BOOKING_ID,
        provider_id: p.id,
        source: "SYSTEM",
        type: "REJECTED",
        reason: "SIM_PRE_REJECTED",
        responded_at: new Date().toISOString(),
      });
    }
  }

  await fetch(`${SUPABASE_URL}/rest/v1/booking_offers`, {
    method: "POST",
    headers: svcHeaders,
    body: JSON.stringify(initialOffers),
  });

  const payload = {
    action: "start",
    booking_id: TEST_BOOKING_ID,
    ...(simulateNowIso ? { simulate_now_iso: simulateNowIso } : {}),
  };
  const dispatchHeaders = await getDispatchHeaders();
  const adRes = await fetch(`${SUPABASE_URL}/functions/v1/auto-dispatch`, {
    method: "POST",
    headers: dispatchHeaders,
    body: JSON.stringify(payload),
  });
  const adJson = await adRes.json().catch(() => ({}));

  if (scenarioId === "compare_demo") {
    // Tự cho 3 cô nhận ca: #2 (bằng giá) · #4 (rẻ hơn) · #7 (đắt hơn) để Phụ huynh có thể bấm So sánh.
    const accepted = [];
    for (const idx of [2, 4, 7]) {
      const p = SIM_PROVIDERS[idx - 1];
      const r = await providerAcceptOffer(idx);
      accepted.push(`${p.name} (${r.ok ? "đã nhận" : "lỗi: " + r.error})`);
    }
    return {
      scenario: scenarioId,
      dispatch_mode: adJson.dispatch_mode,
      message: `3 cô đã nhận ca: ${accepted.join(" · ")}. Mở máy Phụ huynh → bấm “So sánh 2 người chăm sóc”.`,
    };
  }

  if (scenarioId === "multi_booking_conflict") {
    await ensureSecondBookingCloned(schedulePatch);
    const ad2Res = await fetch(`${SUPABASE_URL}/functions/v1/auto-dispatch`, {
      method: "POST",
      headers: dispatchHeaders,
      body: JSON.stringify({ action: "start", booking_id: SECOND_BOOKING_ID }),
    });
    const ad2Json = await ad2Res.json().catch(() => ({}));
    // Đẩy thêm offer PENDING của đơn 2 vào đúng cô #1 (Minh Anh) để test 1 cô nhận 2 đơn trùng lịch cùng lúc.
    const bm1 = SIM_PROVIDERS[0];
    if (bm1) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/booking_offers?booking_id=eq.${SECOND_BOOKING_ID}&type=eq.PENDING`,
        { method: "DELETE", headers: svcHeaders },
      );
      await fetch(`${SUPABASE_URL}/rest/v1/booking_offers`, {
        method: "POST",
        headers: svcHeaders,
        body: JSON.stringify({
          booking_id: SECOND_BOOKING_ID,
          provider_id: bm1.id,
          source: "ADMIN",
          type: "PENDING",
          match_rank: 1,
          offered_at: new Date().toISOString(),
          deadline_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
        }),
      });
    }
    return {
      scenario: scenarioId,
      primary: adJson,
      secondary: ad2Json,
      note: "Cả 2 đơn trùng lịch (BKLOC153404 & BKLOC200002) đã đẩy vào cùng máy #1 Minh Anh.",
    };
  }

  return {
    scenario: scenarioId,
    ...adJson,
  };
}

async function runDispatchAction(action) {
  const allowed = new Set(["advance_next", "tick", "pause", "resume", "status"]);
  if (!allowed.has(action)) {
    throw new Error(`Unsupported action: ${action}`);
  }
  const body =
    action === "tick"
      ? { action: "tick" }
      : { action, booking_id: TEST_BOOKING_ID };
  const dispatchHeaders = await getDispatchHeaders();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/auto-dispatch`, {
    method: "POST",
    headers: dispatchHeaders,
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({}));
}

const SLOT_ACCOUNTS = IS_STAGING
  ? [
      "phuhuynh.hn@momhub.vn",
      "baomau.cg01@momhub.vn",
      "baomau.cg02@momhub.vn",
      "baomau.cg03@momhub.vn",
      "baomau.cg04@momhub.vn",
      "baomau.cg05@momhub.vn",
      "baomau.cg06@momhub.vn",
      "baomau.cg07@momhub.vn",
      "baomau.cg08@momhub.vn",
      "baomau.cg09@momhub.vn",
    ]
  : [
      "lev65794@gmail.com",
      "baomau.sim01@momhub.vn",
      "baomau.sim02@momhub.vn",
      "baomau.sim03@momhub.vn",
      "baomau.sim04@momhub.vn",
      "baomau.sim05@momhub.vn",
      "baomau.sim06@momhub.vn",
      "baomau.sim07@momhub.vn",
      "baomau.sim08@momhub.vn",
      "baomau.sim09@momhub.vn",
    ];

const HOST_ACCOUNTS = Object.fromEntries(
  SLOT_ACCOUNTS.map((email, idx) => [`127.0.0.${idx + 1}`, email])
);

const sessionCache = new Map();

const PARENT_PROFILE_ID = IS_STAGING
  ? "d0000000-0000-4000-8000-000000000001"
  : "bb344a9e-e746-4b4c-b4b0-b970e3a0ecae";

async function getParentWallet() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/wallets?profile_id=eq.${PARENT_PROFILE_ID}&select=balance,available_balance`,
    { headers: svcHeaders }
  );
  const rows = await res.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  return {
    balance: Number(row?.balance ?? 0),
    available_balance: Number(row?.available_balance ?? 0),
  };
}

async function updateParentWallet(mode, amount) {
  const current = await getParentWallet();
  const delta = Math.max(0, Math.round(Number(amount) || 0));
  const next = mode === "add" ? current.available_balance + delta : delta;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/wallets?on_conflict=profile_id`, {
    method: "POST",
    headers: { ...svcHeaders, Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      profile_id: PARENT_PROFILE_ID,
      balance: next,
      available_balance: next,
    }),
  });
  if (!res.ok) throw new Error(`Wallet update failed: ${await res.text()}`);
  return getParentWallet();
}

async function getSessionForEmail(email) {
  if (!email) return null;
  const cached = sessionCache.get(email);
  const nowSec = Math.floor(Date.now() / 1000);
  if (cached && cached.expires_at && cached.expires_at - 120 > nowSec) {
    return cached;
  }
  const password = process.env.SIM_PASSWORD || "Test@123456";
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    console.error(`Auto-login failed for ${email}: HTTP ${res.status}`);
    return null;
  }
  const session = await res.json();
  sessionCache.set(email, session);
  return session;
}

async function getDispatchHeaders() {
  if (!IS_STAGING) return svcHeaders;
  const adminSession = await getSessionForEmail("admin@momhub.vn");
  if (!adminSession?.access_token) return svcHeaders;
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${adminSession.access_token}`,
    "Content-Type": "application/json",
  };
}

function readJsonReq(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
};

const server = http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  if (urlPath === "/api/health" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ ok: true, env: SIM_ENV, supabase_url: SUPABASE_URL }));
    return;
  }

  if (urlPath === "/api/reset-local-booking" && req.method === "POST") {
    try {
      const data = await runScenario("day_same_ward");
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true, data }));
    } catch (err) {
      res.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify({ ok: false, error: String(err) }));
    }
    return;
  }

  if (urlPath === "/api/scenario" && req.method === "POST") {
    try {
      const body = await readJsonReq(req);
      const data = await runScenario(String(body.scenario || "day_all_6_tiers"));
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true, data }));
    } catch (err) {
      res.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify({ ok: false, error: String(err) }));
    }
    return;
  }

  if (urlPath === "/api/dispatch-action" && req.method === "POST") {
    try {
      const body = await readJsonReq(req);
      const data = await runDispatchAction(String(body.action || "status"));
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true, data }));
    } catch (err) {
      res.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify({ ok: false, error: String(err) }));
    }
    return;
  }

  if (urlPath === "/api/parent-wallet" && (req.method === "GET" || req.method === "POST")) {
    try {
      let data;
      if (req.method === "POST") {
        const body = await readJsonReq(req);
        data = await updateParentWallet(String(body.mode || "add"), body.amount);
      } else {
        data = await getParentWallet();
      }
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true, data }));
    } catch (err) {
      res.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(JSON.stringify({ ok: false, error: String(err) }));
    }
    return;
  }

  if (urlPath === "/flutter_service_worker.js") {
    res.writeHead(200, {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(`self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.registration.unregister()));
});`);
    return;
  }

  // Route /flutter/* -> Flutter Web build with per-slot isolated localStorage & auto-login
  const isFlutterRoute = urlPath === "/flutter" || urlPath.startsWith("/flutter/");
  const parsedUrl = new URL(req.url || "/", "http://localhost");
  const slotParam = parsedUrl.searchParams.get("slot");
  const hasSimDist = fs.existsSync(path.join(SIM_DIST, "index.html"));

  const activeRoot = isFlutterRoute || !hasSimDist ? FLUTTER_ROOT : SIM_DIST;
  const relPath = isFlutterRoute
    ? urlPath.replace(/^\/flutter\/?/, "") || "index.html"
    : urlPath === "/"
      ? "index.html"
      : urlPath.replace(/^\/+/, "");

  let filePath = path.join(activeRoot, relPath);
  if (!filePath.startsWith(activeRoot)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(activeRoot, "index.html");
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Web build not ready yet.");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html" && activeRoot === FLUTTER_ROOT) {
    const rawHost = String(req.headers.host || "").split(":")[0];
    const slotIdx = slotParam !== null ? Number(slotParam) : -1;
    const slotEmail =
      Number.isInteger(slotIdx) && slotIdx >= 0 && slotIdx < SLOT_ACCOUNTS.length
        ? SLOT_ACCOUNTS[slotIdx]
        : HOST_ACCOUNTS[rawHost];

    let html = fs.readFileSync(filePath, "utf8");
    if (isFlutterRoute) {
      html = html.replace(/<base\s+href="[^"]*"\s*\/?>/i, `<base href="/flutter/">`);
    }
    try {
      const session = await getSessionForEmail(slotEmail);
      if (session) {
        const sessionJsonStr = JSON.stringify(session);
        const inject = `<script>
(function() {
  try {
    var mem = Object.create(null);
    var fakeStorage = {
      get length() { return Object.keys(mem).length; },
      key: function(i) { return Object.keys(mem)[i] || null; },
      getItem: function(k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
      setItem: function(k, v) { mem[String(k)] = String(v); },
      removeItem: function(k) { delete mem[String(k)]; },
      clear: function() { mem = Object.create(null); }
    };
    Object.defineProperty(window, "localStorage", { value: fakeStorage, configurable: true });
    window.localStorage.setItem(${JSON.stringify(SUPABASE_STORAGE_KEY)}, ${JSON.stringify(sessionJsonStr)});
    window.localStorage.setItem("flutter.momhub_caregiver_profile_notice_seen_v2_service_rates_device", "true");
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then(function(regs) {
        regs.forEach(function(r) { r.unregister(); });
      });
    }
  } catch (e) {}
})();
</script>`;
        html = html.replace("<head>", `<head>\n${inject}`);
      }
    } catch (err) {
      console.error("Session inject error:", err);
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
    res.end(html);
    return;
  }

  const isImmutableAsset = [".js", ".wasm", ".ttf", ".woff", ".woff2", ".png", ".jpg", ".svg", ".css"].includes(ext);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": isImmutableAsset ? "public, max-age=3600" : "no-store",
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "0.0.0.0", async () => {
  console.log(`MomHub Simulator Server [${SIM_ENV.toUpperCase()}] listening on http://0.0.0.0:${PORT}`);
  const results = await Promise.all(SLOT_ACCOUNTS.map((e) => getSessionForEmail(e)));
  const okCount = results.filter(Boolean).length;
  console.log(`Pre-warmed ${okCount}/${SLOT_ACCOUNTS.length} ${SIM_ENV.toUpperCase()} sessions!`);
});

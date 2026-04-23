import cron from "node-cron";

const APP_BASE_URL = process.env.APP_BASE_URL;
const ML_SYNC_SECRET = process.env.ML_SYNC_SECRET;

if (!APP_BASE_URL || !ML_SYNC_SECRET) {
  console.error("[worker] faltam env vars: APP_BASE_URL e/ou ML_SYNC_SECRET");
  process.exit(1);
}

const ENDPOINT = `${APP_BASE_URL.replace(/\/$/, "")}/api/public/ml/sync`;

async function callSync(body, label) {
  const startedAt = Date.now();
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ML_SYNC_SECRET}`,
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    const ms = Date.now() - startedAt;
    if (!res.ok) {
      console.error(`[${label}] HTTP ${res.status} (${ms}ms): ${text.slice(0, 500)}`);
      return;
    }
    console.log(`[${label}] OK (${ms}ms): ${text.slice(0, 500)}`);
  } catch (e) {
    console.error(`[${label}] erro:`, e instanceof Error ? e.message : e);
  }
}

// Sync rápido a cada 15 min: pedidos + perguntas dos últimos 2 dias
cron.schedule("*/15 * * * *", () => {
  callSync({ slug: "all", resource: "orders", days: 2 }, "fast/orders");
  callSync({ slug: "all", resource: "questions", days: 2 }, "fast/questions");
});

// Full diário às 04:30 UTC: tudo, últimos 7 dias
cron.schedule("30 4 * * *", () => {
  callSync({ slug: "all", resource: "all", days: 7 }, "daily/full");
});

console.log(`[worker] iniciado. APP_BASE_URL=${APP_BASE_URL}`);
console.log("[worker] cron rápido (*/15 min) registrado");
console.log("[worker] cron diário (04:30 UTC) registrado");

// Mantém o processo vivo
setInterval(() => {}, 1 << 30);

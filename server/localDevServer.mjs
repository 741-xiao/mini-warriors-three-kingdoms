import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KV_FILE = path.join(__dirname, '.local-kv.json');
const PORT = Number(process.env.PORT || 8787);
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'dev_admin_123';

// 正式接入支付宝 Vibe Pay 时在环境变量填入以下参数即可自动切换生产/沙箱真实 RSA2 签名：
const ALIPAY_APP_ID = process.env.ALIPAY_APP_ID || '';
const ALIPAY_PRIVATE_KEY = process.env.ALIPAY_PRIVATE_KEY || '';
const ALIPAY_PUBLIC_KEY = process.env.ALIPAY_PUBLIC_KEY || '';
const ALIPAY_GATEWAY = process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do';
const ALIPAY_NOTIFY_URL = process.env.ALIPAY_NOTIFY_URL || `http://localhost:${PORT}/api/vibepay/notify`;
const SANDBOX_MODE = process.env.VIBEPAY_SANDBOX === 'true' && process.env.NODE_ENV !== 'production';

const SKU_CATALOG = {
  prod_first_topup_6: { name: '首充 6 元 · 无双神将礼包', priceCny: 6 },
  prod_monthly_gold: { name: '黄金太守月卡', priceCny: 30 },
  prod_battle_pass: { name: '群雄逐鹿 · 进阶虎符战令', priceCny: 68 },
  prod_ad_free: { name: '永久免广告 · 尊享买断特权', priceCny: 18 },
};

function loadKV() {
  try {
    if (fs.existsSync(KV_FILE)) {
      return JSON.parse(fs.readFileSync(KV_FILE, 'utf-8'));
    }
  } catch {
    // ignore
  }
  return {};
}

function saveKV(store) {
  fs.writeFileSync(KV_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...CORS });
  res.end(JSON.stringify(data));
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...CORS });
  res.end(html);
}

function readRawBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve) => {
    let buf = '';
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += Buffer.byteLength(chunk);
      if (size > maxBytes) {
        tooLarge = true;
        req.destroy();
        return;
      }
      buf += chunk;
    });
    req.on('end', () => resolve(tooLarge ? null : buf));
  });
}

/** 构造标准支付宝 OpenAPI RSA2 签名串（用于正式上线 alipay.aipay.nowpay.purchase.create / trade.wap.pay） */
function buildAlipaySignedUrl(params) {
  const sortedKeys = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '' && k !== 'sign')
    .sort();
  const signContent = sortedKeys.map((k) => `${k}=${params[k]}`).join('&');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signContent, 'utf8');
  const sign = signer.sign(ALIPAY_PRIVATE_KEY, 'base64');
  const qs = new URLSearchParams({ ...params, sign }).toString();
  return `${ALIPAY_GATEWAY}?${qs}`;
}

/** 支付宝异步通知 RSA2 公钥验签 */
function verifyAlipayNotifySign(params) {
  if (!ALIPAY_PUBLIC_KEY) return SANDBOX_MODE; // 本地沙箱仿真模式放行
  const sign = params.sign;
  if (!sign) return false;
  const sortedKeys = Object.keys(params)
    .filter((k) => k !== 'sign' && k !== 'sign_type' && params[k] !== undefined && params[k] !== '')
    .sort();
  const content = sortedKeys.map((k) => `${k}=${params[k]}`).join('&');
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(content, 'utf8');
  return verifier.verify(ALIPAY_PUBLIC_KEY, sign, 'base64');
}

function renderSandboxCashierHtml(order) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>支付宝 Vibe Pay 收银台（沙箱联调）</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, "Microsoft YaHei", sans-serif; }
    body { margin: 0; min-height: 100vh; background: #f2f5fa; display: flex; align-items: center; justify-content: center; padding: 16px; }
    .card { width: 100%; max-width: 420px; background: #fff; border-radius: 16px; box-shadow: 0 14px 40px rgba(22, 119, 255, 0.14); overflow: hidden; }
    .head { background: linear-gradient(135deg, #1677ff 0%, #0958d9 100%); color: #fff; padding: 20px 22px; display: flex; align-items: center; justify-content: space-between; }
    .logo { font-size: 20px; font-weight: 900; letter-spacing: 1px; }
    .badge { font-size: 11px; background: rgba(255,255,255,0.2); padding: 3px 10px; border-radius: 999px; font-weight: 700; }
    .body { padding: 22px; }
    .price-box { text-align: center; padding: 14px 0 18px; border-bottom: 1px dashed #e5e7eb; }
    .price { font-size: 40px; font-weight: 900; color: #111827; }
    .price span { font-size: 20px; margin-right: 2px; }
    .row { display: flex; justify-content: space-between; font-size: 13px; color: #4b5563; margin-top: 12px; }
    .row b { color: #111827; }
    .btn { margin-top: 22px; width: 100%; padding: 13px; border: none; border-radius: 10px; background: #1677ff; color: #fff; font-size: 16px; font-weight: 800; cursor: pointer; }
    .btn:hover { background: #0958d9; }
    .btn:disabled { background: #93c5fd; cursor: not-allowed; }
    .ok { margin-top: 16px; padding: 12px; border-radius: 10px; background: #ecfdf5; border: 1px solid #10b981; color: #065f46; font-size: 13px; font-weight: 700; text-align: center; display: none; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div class="logo">支付宝 · Vibe Pay</div>
      <div class="badge">AI 付沙箱联调</div>
    </div>
    <div class="body">
      <div class="price-box">
        <div style="font-size:13px;color:#6b7280;margin-bottom:4px;">《小小军团：合战三国》智能收款</div>
        <div class="price"><span>¥</span>${order.amountCny.toFixed(2)}</div>
      </div>
      <div class="row"><span>商品名称</span><b>${order.productName}</b></div>
      <div class="row"><span>商户订单号</span><b>${order.outTradeNo}</b></div>
      <div class="row"><span>收款方式</span><b>支付宝 Vibe Pay（智能收款套件）</b></div>
      <button id="payBtn" class="btn">确认支付 ¥${order.amountCny.toFixed(2)}</button>
      <div id="okBox" class="ok">支付成功！已自动触发异步回调通知游戏发货，可关闭本页返回游戏查看奖励。</div>
    </div>
  </div>
  <script>
    const btn = document.getElementById('payBtn');
    const okBox = document.getElementById('okBox');
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = '正在完成支付宝安全扣款...';
      try {
        const res = await fetch('/api/vibepay/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            out_trade_no: '${order.outTradeNo}',
            trade_no: '2026VP' + Date.now(),
            trade_status: 'TRADE_SUCCESS',
            total_amount: '${order.amountCny.toFixed(2)}'
          })
        });
        if (res.ok) {
          btn.textContent = '支付已完成 ✓';
          btn.style.background = '#10b981';
          okBox.style.display = 'block';
        }
      } catch (e) {
        btn.disabled = false;
        btn.textContent = '重试支付';
      }
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      service: 'mw3k-alipay-vibepay-server',
      mode: ALIPAY_APP_ID && ALIPAY_PRIVATE_KEY ? 'alipay_openapi' : SANDBOX_MODE ? 'sandbox_cashier' : 'unconfigured',
      ts: Date.now(),
    });
    return;
  }

  // ==================== 1. 支付宝 Vibe Pay 统一下单 ====================
  if (req.method === 'POST' && url.pathname === '/api/vibepay/create') {
    try {
      const body = JSON.parse((await readRawBody(req)) || '{}');
      const productId = String(body.productId || '').trim();
      const deviceId = String(body.deviceId || '').trim();
      const sku = SKU_CATALOG[productId];
      if (!sku) {
        sendJson(res, 400, { ok: false, message: `未知商品 SKU: ${productId}` });
        return;
      }
      if (!deviceId) {
        sendJson(res, 400, { ok: false, message: '缺少设备标识 deviceId' });
        return;
      }

      const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
      const outTradeNo = `VP_${Date.now()}_${rand}`;
      const order = {
        outTradeNo,
        productId,
        productName: sku.name,
        amountCny: sku.priceCny,
        deviceId,
        status: 'PENDING',
        tradeNo: null,
        createdAt: Date.now(),
        paidAt: null,
      };

      const store = loadKV();
      store[`vp_order:${outTradeNo}`] = order;
      saveKV(store);

      // 若已配置正式支付宝 AppID + 私钥，生成标准支付宝 OpenAPI RSA2 签名收银台 URL
      let payUrl = null;
      let mode = SANDBOX_MODE ? 'sandbox_cashier' : 'unconfigured';
      if (SANDBOX_MODE) payUrl = `http://localhost:${PORT}/vibepay/cashier?out_trade_no=${encodeURIComponent(outTradeNo)}`;

      if (ALIPAY_APP_ID && ALIPAY_PRIVATE_KEY) {
        const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
        payUrl = buildAlipaySignedUrl({
          app_id: ALIPAY_APP_ID,
          method: 'alipay.aipay.nowpay.purchase.create',
          format: 'JSON',
          charset: 'utf-8',
          sign_type: 'RSA2',
          timestamp: nowStr,
          version: '1.0',
          notify_url: ALIPAY_NOTIFY_URL,
          biz_content: JSON.stringify({
            out_trade_no: outTradeNo,
            total_amount: sku.priceCny.toFixed(2),
            subject: sku.name,
            product_code: 'VIBE_PAY_DIGITAL',
            passback_params: encodeURIComponent(JSON.stringify({ productId, deviceId })),
          }),
        });
        mode = 'alipay_openapi';
      }

      console.log(`[VibePay] Created order ${outTradeNo} (${sku.name} ¥${sku.priceCny}) mode=${mode}`);
      sendJson(res, 200, {
        ok: true,
        outTradeNo,
        productId,
        productName: sku.name,
        amountCny: sku.priceCny,
        payUrl,
        mode,
      });
    } catch {
      sendJson(res, 400, { ok: false, message: '请求体 JSON 格式错误' });
    }
    return;
  }

  // ==================== 2. 本地仿真支付宝 Vibe Pay 收银台页面 ====================
  if (req.method === 'GET' && url.pathname === '/vibepay/cashier') {
    const outTradeNo = url.searchParams.get('out_trade_no') || '';
    const store = loadKV();
    const order = store[`vp_order:${outTradeNo}`];
    if (!order) {
      sendHtml(res, 404, '<h3>订单不存在或已过期</h3>');
      return;
    }
    sendHtml(res, 200, renderSandboxCashierHtml(order));
    return;
  }

  // ==================== 3. 支付宝异步通知回调 + RSA2 验签 ====================
  if (req.method === 'POST' && url.pathname === '/api/vibepay/notify') {
    const raw = await readRawBody(req);
    if (raw === null) {
      sendJson(res, 413, { ok: false, message: 'Request body too large' });
      return;
    }
    let params = {};
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('application/x-www-form-urlencoded')) {
      for (const [k, v] of new URLSearchParams(raw).entries()) params[k] = v;
    } else {
      try { params = JSON.parse(raw || '{}'); } catch { params = {}; }
    }

    if (!verifyAlipayNotifySign(params)) {
      console.warn('[VibePay] Notify RSA2 signature verification failed');
      res.writeHead(400, CORS);
      res.end('fail');
      return;
    }

    const outTradeNo = String(params.out_trade_no || '');
    const tradeStatus = String(params.trade_status || '');
    const tradeNo = String(params.trade_no || `VP_TX_${Date.now()}`);
    const store = loadKV();
    const order = store[`vp_order:${outTradeNo}`];
    const amount = Number(params.total_amount);
    if (!order || !['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(tradeStatus) ||
        !Number.isFinite(amount) || Math.abs(amount - order.amountCny) > 0.001) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', ...CORS });
      res.end('fail');
      return;
    }
    if (order.status !== 'PAID') {
      order.status = 'PAID';
      order.tradeNo = tradeNo;
      order.paidAt = Date.now();
      saveKV(store);
      console.log(`[VibePay] Notify PAID: ${outTradeNo} (trade_no=${tradeNo})`);
    }

    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...CORS });
    res.end('success');
    return;
  }

  // ==================== 4. 前端轮询查单 ====================
  if (req.method === 'GET' && url.pathname === '/api/vibepay/query') {
    const outTradeNo = url.searchParams.get('out_trade_no') || '';
    const store = loadKV();
    const order = store[`vp_order:${outTradeNo}`];
    if (!order) {
      sendJson(res, 404, { ok: false, message: '订单不存在' });
      return;
    }
    sendJson(res, 200, {
      ok: true,
      outTradeNo: order.outTradeNo,
      productId: order.productId,
      amountCny: order.amountCny,
      status: order.status,
      tradeNo: order.tradeNo,
      paidAt: order.paidAt,
    });
    return;
  }

  // ==================== 5. 按设备恢复已购永久权益（对应 purchase.consult） ====================
  if (req.method === 'GET' && url.pathname === '/api/vibepay/orders') {
    const deviceId = url.searchParams.get('deviceId') || '';
    if (!deviceId || deviceId.length > 256) {
      sendJson(res, 400, { ok: false, message: 'Invalid deviceId' });
      return;
    }
    const store = loadKV();
    const paidOrders = Object.values(store)
      .filter((rec) => rec && rec.outTradeNo && rec.deviceId === deviceId && rec.status === 'PAID')
      .map((rec) => ({
        outTradeNo: rec.outTradeNo,
        productId: rec.productId,
        amountCny: rec.amountCny,
        tradeNo: rec.tradeNo,
        paidAt: rec.paidAt,
      }));
    sendJson(res, 200, { ok: true, orders: paidOrders });
    return;
  }

  sendJson(res, 404, { ok: false, message: 'Not Found' });
});

server.listen(PORT, () => {
  console.log(`[mw3k-alipay-vibepay-server] Listening on http://localhost:${PORT}`);
});

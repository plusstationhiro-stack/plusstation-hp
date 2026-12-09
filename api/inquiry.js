const { Resend } = require("resend");

const FEATURE_LABELS = {
  condition: "コンディション管理",
  video: "動画メニュー配信",
  injury: "怪我管理",
  physical: "フィジカル分析",
  schedule: "スケジュール・お知らせ共有",
  site: "チーム専用サイト"
};

const SIZE_LABELS = {
  "1-20": "〜20人",
  "21-50": "21〜50人",
  "51-100": "51〜100人",
  "101+": "101人以上",
  undecided: "未定"
};

function asString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function asArray(value) {
  if (Array.isArray(value)) {
    return value.map(asString).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function line(label, value) {
  return label + "：" + (value || "（未入力）");
}

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { ok: false, error: "turnstile_not_configured" };
  }
  if (!token) {
    return { ok: false, error: "turnstile_missing" };
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (ip) body.set("remoteip", ip);

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body
    }
  );
  const data = await response.json();
  if (!data.success) {
    return { ok: false, error: "turnstile_failed" };
  }
  return { ok: true };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "method_not_allowed" });
    return;
  }

  let payload = req.body;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch (e) {
      res.status(400).json({ ok: false, error: "invalid_json" });
      return;
    }
  }
  payload = payload || {};

  // Honeypot: bots fill this; treat as success without sending
  if (asString(payload.website)) {
    res.status(200).json({ ok: true });
    return;
  }

  const teamName = asString(payload.teamName);
  const contactName = asString(payload.contactName);
  const email = asString(payload.email);
  const teamSize = asString(payload.teamSize);
  const features = asArray(payload.features);
  const message = asString(payload.message);
  const turnstileToken = asString(payload.turnstileToken);
  const utm = asString(payload.utm);

  const fieldErrors = {};
  if (!teamName) fieldErrors.teamName = "入力してください";
  if (!contactName) fieldErrors.contactName = "入力してください";
  if (!email) {
    fieldErrors.email = "入力してください";
  } else if (!isValidEmail(email)) {
    fieldErrors.email = "メールアドレスの形式が正しくありません";
  }
  if (!teamSize || !SIZE_LABELS[teamSize]) {
    fieldErrors.teamSize = "入力してください";
  }
  if (!features.length) {
    fieldErrors.features = "入力してください";
  } else if (features.some(function (f) { return !FEATURE_LABELS[f]; })) {
    fieldErrors.features = "入力してください";
  }

  if (Object.keys(fieldErrors).length) {
    res.status(400).json({ ok: false, error: "validation", fieldErrors });
    return;
  }

  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.headers["x-real-ip"] ||
    "";

  try {
    const turnstile = await verifyTurnstile(turnstileToken, ip);
    if (!turnstile.ok) {
      res.status(400).json({ ok: false, error: "turnstile" });
      return;
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: "turnstile_error" });
    return;
  }

  if (!process.env.RESEND_API_KEY) {
    res.status(500).json({ ok: false, error: "resend_not_configured" });
    return;
  }

  const featureText = features
    .map(function (f) {
      return FEATURE_LABELS[f];
    })
    .join("、");

  const notifyBody = [
    line("団体名・チーム名", teamName),
    line("ご担当者名", contactName),
    line("メールアドレス", email),
    line("想定人数", SIZE_LABELS[teamSize]),
    line("使いたい機能", featureText),
    line("ご相談内容", message),
    line("UTM", utm || "（なし）")
  ].join("\n");

  const confirmBody =
    contactName +
    "様\n" +
    "お問い合わせありがとうございます。\n" +
    "内容を受け付けました。確認のうえ、1営業日以内に料金の目安をメールでお送りします。\n" +
    "電話の売り込みはしません。\n" +
    "株式会社Plus Station\n" +
    "高石知洋";

  const resend = new Resend(process.env.RESEND_API_KEY);

  try {
    const notify = await resend.emails.send({
      from: "Plus Station Team フォーム <no-reply@plus-station.jp>",
      to: ["plusstation.hiro@gmail.com"],
      replyTo: email,
      subject: teamName + "（料金の目安）",
      text: notifyBody
    });

    if (notify.error) {
      res.status(502).json({ ok: false, error: "notify_failed" });
      return;
    }

    const confirm = await resend.emails.send({
      from: "株式会社Plus Station <no-reply@plus-station.jp>",
      to: [email],
      subject: "お問い合わせを受け付けました",
      text: confirmBody
    });

    if (confirm.error) {
      // 通知は届いているので成功扱い（自動返信だけ失敗）
      console.error("confirm_failed", confirm.error);
    }

    res.status(200).json({ ok: true });
  } catch (e) {
    console.error("inquiry_send_error", e);
    res.status(502).json({ ok: false, error: "send_failed" });
  }
};

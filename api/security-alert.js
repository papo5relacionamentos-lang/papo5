const nodemailer = require("nodemailer");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const email = String(body.email || "").trim().toLowerCase();
    const userName = String(body.userName || "Membro Papo5").trim();
    const deviceLabel = String(body.deviceLabel || "Dispositivo não identificado").trim();
    const reason = String(body.reason || "Novo dispositivo ou navegador detectado").trim();

    if (!email || !email.includes("@")) {
      return res.status(400).json({ ok: false, error: "E-mail inválido" });
    }

    const forwarded = req.headers["x-forwarded-for"] || "";
    const clientIp = String(forwarded).split(",")[0].trim() || req.headers["x-real-ip"] || "IP não disponível";
    const city = decodeURIComponent(req.headers["x-vercel-ip-city"] || "");
    const region = decodeURIComponent(req.headers["x-vercel-ip-country-region"] || "");
    const country = decodeURIComponent(req.headers["x-vercel-ip-country"] || "");
    const locationParts = [city, region, country].filter(Boolean);
    const locationText = locationParts.length ? locationParts.join(" - ") : "Localização aproximada indisponível";

    const dateBr = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");

    if (!gmailUser || !gmailPass) {
      return res.status(500).json({ ok: false, error: "Credenciais de e-mail não configuradas na Vercel" });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass
      }
    });

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
        <div style="background: #d94e34; color: #ffffff; padding: 18px 22px;">
          <h2 style="margin: 0; font-size: 20px;">Papo5 • Alerta de Segurança</h2>
        </div>
        <div style="padding: 22px; color: #1f2937; line-height: 1.55;">
          <p>Olá, <strong>${escapeHtml(userName)}</strong>,</p>
          <p>Identificamos um novo acesso à sua conta no <strong>Papo5</strong> a partir de outro dispositivo ou rede:</p>
          <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 14px;">
            <div><strong>Motivo:</strong> ${escapeHtml(reason)}</div>
            <div><strong>Dispositivo / Navegador:</strong> ${escapeHtml(deviceLabel)}</div>
            <div><strong>Endereço IP:</strong> ${escapeHtml(clientIp)}</div>
            <div><strong>Localização aproximada:</strong> ${escapeHtml(locationText)}</div>
            <div><strong>Data e hora (Brasília):</strong> ${escapeHtml(dateBr)}</div>
          </div>
          <p><strong>Se foi você mesmo</strong>, pode desconsiderar esta mensagem com tranquilidade.</p>
          <p style="color: #b91c1c;"><strong>Se não foi você</strong>, recomendamos que acesse o Papo5 imediatamente e redefina sua senha na tela de login ("Esqueci minha senha / Redefinir senha").</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 18px 0;" />
          <p style="font-size: 12px; color: #6b7280; margin: 0;">Equipe de Segurança Papo5 • Relacionamentos Reais</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Segurança Papo5" <${gmailUser}>`,
      to: email,
      subject: "⚠️ Alerta de Segurança Papo5: Novo acesso detectado na sua conta",
      html: htmlContent
    });

    return res.status(200).json({
      ok: true,
      ip: clientIp,
      location: locationText,
      deviceLabel,
      sentAt: dateBr
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || "Erro ao enviar alerta" });
  }
};

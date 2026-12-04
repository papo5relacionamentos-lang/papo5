const admin = require("firebase-admin");

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, status: "Webhook Papo5 ativo" });
  }

  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const eventType = String(
      payload.webhook_event_type ||
      payload.order_status ||
      payload.event ||
      ""
    ).toLowerCase();

    const customerEmail = String(
      (payload.Customer && payload.Customer.email) ||
      (payload.customer && payload.customer.email) ||
      payload.email ||
      ""
    ).trim().toLowerCase();

    const productId = String(
      (payload.Product && (payload.Product.product_id || payload.Product.id)) ||
      (payload.product && (payload.product.product_id || payload.product.id)) ||
      ""
    ).trim();

    const productName = String(
      (payload.Product && payload.Product.product_name) ||
      (payload.product && payload.product.name) ||
      ""
    ).toLowerCase();

    if (!customerEmail) {
      return res.status(200).json({ ignored: true, reason: "E-mail ausente no payload" });
    }

    const userSnap = await db.collection("users").where("email", "==", customerEmail).limit(1).get();
    if (userSnap.empty) {
      return res.status(200).json({ ignored: true, reason: "Usuário não encontrado no Firestore", email: customerEmail });
    }

    const userRef = userSnap.docs[0].ref;
    const userData = userSnap.docs[0].data() || {};

    const isApproved =
      eventType.includes("paid") ||
      eventType.includes("approved") ||
      eventType.includes("renewed") ||
      eventType.includes("subscription_active");

    const isRevoked =
      eventType.includes("refunded") ||
      eventType.includes("chargedback") ||
      eventType.includes("canceled") ||
      eventType.includes("expired") ||
      eventType.includes("past_due");

    const updates = {
      ultimoEventoKiwify: eventType,
      atualizadoKiwifyEm: admin.firestore.FieldValue.serverTimestamp()
    };

    const isFidelidade = productId === "uOdficX" || productName.includes("fidelidade") || productName.includes("clube");

    if (isApproved) {
      if (isFidelidade) {
        updates.assinaturaAtiva = true;
        updates.mesesAssinatura = Number(userData.mesesAssinatura || 0) + 1;
      } else if (productId === "bXEKKBk" || productName.includes("quebra-gelo") || productName.includes("quebra gelo")) {
        updates.nivelPassaporte = Math.max(Number(userData.nivelPassaporte || 0), 1);
      } else if (productId === "AV6KAkj" || productName.includes("bom de papo")) {
        updates.nivelPassaporte = Math.max(Number(userData.nivelPassaporte || 0), 2);
      } else if (productId === "IKSbGi9" || productName.includes("conexão real") || productName.includes("conexao real")) {
        updates.nivelPassaporte = Math.max(Number(userData.nivelPassaporte || 0), 3);
      }
    } else if (isRevoked && isFidelidade) {
      updates.assinaturaAtiva = false;
    }

    await userRef.set(updates, { merge: true });
    return res.status(200).json({ ok: true, email: customerEmail, updates });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

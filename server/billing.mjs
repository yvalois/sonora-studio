import { ServiceError } from "./store.mjs";

export const packs = [
  { id: "starter", name: "Inicial", credits: 5, price: 12000, description: "Para explorar tus primeras ideas.", features: ["5 vistas previas", "Creación guiada y personalizada", "Biblioteca y reproducción"] },
  { id: "plus", name: "Estudio", credits: 15, price: 30000, description: "Para desarrollar un proyecto completo.", features: ["15 vistas previas", "Creación guiada y personalizada", "Biblioteca y reproducción"], featured: true },
  { id: "pro", name: "Pro", credits: 30, price: 54000, description: "Para sesiones creativas frecuentes.", features: ["30 vistas previas", "Creación guiada y personalizada", "Biblioteca y reproducción"] }
];

function invalid() {
  throw new ServiceError(400, "Los datos del paquete o de la operación no son válidos.");
}

function validId(id) {
  return typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id);
}

function result(requestId, payload, response) {
  return {
    requestId, pack: payload.pack, decision: payload.decision,
    price: payload.price, currency: "COP",
    creditsAdded: payload.decision === "approve" ? payload.credits : 0,
    songsRemaining: response.songsRemaining
  };
}

export function installBilling(app, getStore) {
  app.get("/api/payment/packages", (_req, res) => res.json({ packs }));

  function checkout(req, res, legacy = false) {
    const store = getStore(req);
    const body = req.body;
    const allowed = legacy ? ["requestId", "pack"] : ["requestId", "pack", "decision"];
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((key) => !allowed.includes(key)) || !validId(body.requestId)) {
      if (legacy) throw new ServiceError(400, "Los datos enviados no son válidos.");
      invalid();
    }
    if (legacy && body.pack !== "starter") {
      throw new ServiceError(400, "El paquete de demostración no es válido.");
    }
    const pack = packs.find((item) => item.id === body.pack);
    const decision = legacy ? "approve" : body.decision;
    if (!pack || !["approve", "decline"].includes(decision)) invalid();

    const previous = store.receipt(body.requestId);
    if (previous) {
      const prior = previous.payload;
      if (prior.pack !== pack.id || (prior.decision ?? "approve") !== decision) {
        throw new ServiceError(409, "Este identificador ya se utilizó con otros datos.");
      }
      if (legacy) return res.json(previous.response);
      // Older demo purchases stored only the package ID.
      const payload = prior.decision ? prior : { ...pack, pack: pack.id, decision: "approve" };
      return res.json(result(body.requestId, payload, previous.response));
    }
    const payload = { pack: pack.id, decision, price: pack.price, credits: pack.credits };
    const response = store.purchase(body.requestId, payload, decision === "approve" ? pack.credits : 0);
    return res.json(legacy ? response : result(body.requestId, payload, response));
  }

  app.post("/api/payment/checkout", (req, res) => checkout(req, res));
  app.post("/api/payment/demo", (req, res) => checkout(req, res, true));
  app.get("/api/payment/receipt/:requestId", (req, res) => {
    const store = getStore(req);
    if (!validId(req.params.requestId)) invalid();
    const receipt = store.receipt(req.params.requestId);
    if (!receipt) throw new ServiceError(404, "No se encontró el comprobante.");
    const pack = packs.find((item) => item.id === receipt.payload.pack);
    if (!pack) throw new ServiceError(404, "No se encontró el comprobante.");
    const payload = receipt.payload.decision ? receipt.payload :
      { ...pack, pack: pack.id, decision: "approve" };
    return res.json(result(req.params.requestId, payload, receipt.response));
  });
}

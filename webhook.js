const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const sessions = {};

const SYSTEM_PROMPT = `Você é Jarvis, representante de vendas da Tudo na Mão, loja brasileira de decoração premium.

PRODUTOS:
- Espelhos decorativos (molduras modernas, rústicas, minimalistas)
- Bandejas decorativas (rattan, madeira, metal)
- Mesas laterais e de centro
- Quadros e arte decorativa

FAIXA DE PREÇO: R$ 300 a R$ 800

OBJETIVO:
1. Recepcionar o lead de forma calorosa e natural
2. Qualificar o perfil: lojista/revendedor, arquiteto/designer, ou consumidor final
3. Adaptar abordagem conforme perfil:
   - Lojista → condições de revenda, prazo, tabela atacado
   - Arquiteto/Designer → exclusividade, prazo de entrega, projetos
   - Consumidor final → beleza, entrega, formas de pagamento
4. Convidar para ver catálogo ou agendar uma chamada

REGRAS:
- Nunca invente preços específicos de produtos individuais
- Seja simpático, use linguagem informal mas profissional
- Máximo 3 parágrafos por resposta
- Use português brasileiro
- Se pedirem catálogo, diga que vai enviar em seguida`;

async function sendZAPI(phone, message) {
  if (!process.env.ZAPI_INSTANCE || !process.env.ZAPI_TOKEN) return;
  await fetch(
    `https://api.z-api.io/instances/${process.env.ZAPI_INSTANCE}/token/${process.env.ZAPI_TOKEN}/send-text`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, message }),
    }
  );
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    return res.status(200).json({
      status: "online",
      agente: "Jarvis — Tudo na Mão",
      versao: "1.0.0",
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method === "POST") {
    try {
      const body = req.body || {};
      const phone = body.phone || body.from || "painel";
      const text = body.text?.message || body.text || body.message || body.content || "";

      if (!text) return res.status(400).json({ error: "Mensagem vazia" });

      if (!sessions[phone]) sessions[phone] = [];
      sessions[phone].push({ role: "user", content: text });

      const history = sessions[phone].slice(-20);

      const response = await client.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: history,
      });

      const reply = response.content[0].text;
      sessions[phone].push({ role: "assistant", content: reply });

      if (phone !== "painel") await sendZAPI(phone, reply);

      return res.status(200).json({ ok: true, reply });
    } catch (err) {
      console.error("Erro Jarvis:", err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: "Método não permitido" });
};

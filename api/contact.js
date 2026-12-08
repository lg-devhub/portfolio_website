const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'ogusta321@gmail.com';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, message: 'Método não permitido.' });
  }

  const body = await readJsonBody(req);
  const honey = String(body._honey || '').trim();
  if (honey) {
    // Honeypot anti-spam: responde sucesso silenciosamente
    return sendJson(res, 200, { success: true });
  }

  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().slice(0, 180);
  const message = String(body.message || '').trim().slice(0, 4000);

  if (!name) {
    return sendJson(res, 400, { success: false, message: 'Informe seu nome ou empresa.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { success: false, message: 'Informe um e-mail válido.' });
  }
  if (!message) {
    return sendJson(res, 400, { success: false, message: 'Escreva uma mensagem antes de enviar.' });
  }

  const subject = `Contato via Portfólio — ${name}`;

  // 1) Resend (se RESEND_API_KEY estiver configurada na Vercel — 3.000 e-mails/mês grátis)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || 'Portfólio Luiz Gustavo <onboarding@resend.dev>',
          to: [CONTACT_EMAIL],
          reply_to: email,
          subject,
          text: `Nome: ${name}\nE-mail: ${email}\n\nMensagem:\n${message}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;line-height:1.5;color:#1a0805">
              <h2 style="margin:0 0 12px">Nova mensagem pelo portfólio</h2>
              <p><strong>Nome / Empresa:</strong> ${escapeHtml(name)}</p>
              <p><strong>E-mail:</strong> ${escapeHtml(email)}</p>
              <hr style="border:none;border-top:1px solid #e5d6d2;margin:16px 0" />
              <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
            </div>
          `,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.id) {
        return sendJson(res, 200, { success: true, provider: 'resend' });
      }
      return sendJson(res, 502, {
        success: false,
        message: data.message || `Erro no Resend (HTTP ${r.status}).`,
      });
    } catch {
      return sendJson(res, 502, { success: false, message: 'Falha ao conectar com Resend.' });
    }
  }

  // 2) Web3Forms (se WEB3FORMS_KEY estiver configurada na Vercel — gratuito, sem ativação)
  const web3Key = (process.env.WEB3FORMS_KEY || process.env.VITE_WEB3FORMS_KEY || '').trim();
  if (web3Key) {
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: web3Key,
          name,
          email,
          message,
          subject,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.success) {
        return sendJson(res, 200, { success: true, provider: 'web3forms' });
      }
      return sendJson(res, 502, {
        success: false,
        message: data.message || `Erro no Web3Forms (HTTP ${r.status}).`,
      });
    } catch {
      return sendJson(res, 502, { success: false, message: 'Falha ao conectar com Web3Forms.' });
    }
  }

  // 3) Padrão sem chave: relay server-to-server para FormSubmit (elimina CORS no navegador!)
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:5173';
  const proto = req.headers['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');
  const siteOrigin = `${proto}://${host}`;

  try {
    const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(CONTACT_EMAIL)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: siteOrigin,
        Referer: `${siteOrigin}/`,
        'User-Agent': 'Mozilla/5.0 (compatible; PortfolioContact/1.0)',
      },
      body: JSON.stringify({
        name,
        email,
        message,
        _subject: subject,
        _template: 'table',
        _captcha: 'false',
      }),
    });

    const raw = await r.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch {
      data = {};
    }

    const lower = String(data.message || raw || '').toLowerCase();
    const needsActivation =
      lower.includes('activat') ||
      lower.includes('confirm your email') ||
      lower.includes('activate form');

    if (needsActivation) {
      return sendJson(res, 200, {
        success: false,
        needsActivation: true,
        message: data.message || 'Formulário precisa da ativação única por e-mail.',
      });
    }

    if (r.ok && (data.success === true || data.success === 'true')) {
      return sendJson(res, 200, { success: true, provider: 'formsubmit' });
    }

    const friendly =
      typeof data.message === 'string' && data.message.trim()
        ? data.message.trim()
        : `FormSubmit retornou HTTP ${r.status} (ative uma vez em nova aba ou configure WEB3FORMS_KEY / RESEND_API_KEY na Vercel).`;

    return sendJson(res, 502, { success: false, message: friendly });
  } catch {
    return sendJson(res, 502, {
      success: false,
      message: 'Não foi possível alcançar o serviço de envio de e-mail.',
    });
  }
}

// Edge Function: envía el aviso "¡Quedan 3 días!" a los profesores Premium.
// Secretos necesarios (Edge Functions → Secrets): BREVO_API_KEY, MAIL_FROM, CRON_SECRET
// Opcional: APP_URL (por defecto https://classpay.github.io/-ClassPay/), MAIL_FROM_NAME
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function buildEmail({ title, dueDate, names, appUrl }) {
  const fecha = new Date(dueDate + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' })
  const rows = names.map((n) => `<tr><td style="padding:11px 14px;background:#F3ECDF;border-radius:10px;font-size:15px;color:#1D1D1F;">${esc(n)}</td></tr>`).join('')
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3ECDF;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3ECDF;padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td align="center" style="padding-bottom:20px;"><img src="${esc(appUrl)}public/logo-web.png" alt="ClassPay" height="72" style="height:72px;width:auto;display:block;border:0;"></td></tr>
<tr><td style="background:#FBF8F2;border:1px solid #E6DDCD;border-radius:20px;padding:32px 28px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#1D1D1F;">
<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8B7355;font-weight:600;">Aviso de pago</div>
<h1 style="margin:8px 0 14px;font-size:26px;line-height:1.2;font-weight:600;color:#1D1D1F;">¡Quedan 3 días para pagar!</h1>
<p style="margin:0 0 6px;font-size:15px;line-height:1.55;color:#1D1D1F;">La fecha límite de pago de la actividad <strong>${esc(title)}</strong> se acerca.</p>
<p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#6E6E73;">Vence el ${esc(fecha)}.</p>
<p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#6E6E73;">Pagos pendientes (${names.length})</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;">${rows}</table>
<div style="margin-top:26px;"><a href="${esc(appUrl)}" style="display:inline-block;background:#1D1D1F;color:#F3ECDF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:12px;">Abrir ClassPay</a></div>
</td></tr>
<tr><td align="center" style="padding:18px 8px 0;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;color:#8E8E93;">Recibes este aviso porque tienes el plan Premium de ClassPay.</td></tr>
</table></td></tr></table></body></html>`
  const text = `¡Quedan 3 días para pagar!\n\nActividad: ${title}\nVence el ${fecha}.\n\nPagos pendientes (${names.length}):\n${names.map((n) => '- ' + n).join('\n')}\n\n${appUrl}`
  return { html, text }
}

Deno.serve(async (req) => {
  if (!Deno.env.get('CRON_SECRET') || req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 })
  const apiKey = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM')
  if (!apiKey || !from) return new Response(JSON.stringify({ error: 'Faltan BREVO_API_KEY o MAIL_FROM' }), { status: 500 })
  const appUrl = Deno.env.get('APP_URL') || 'https://classpay.github.io/-ClassPay/'

  const sb = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))
  const { data, error } = await sb.rpc('due_reminders_for_today')
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 })

  const out = { due: data.length, sent: 0, skipped: 0, failed: [] }
  for (const r of data) {
    // 1) reservar el aviso (si ya existe → otra ejecución lo envió: se omite)
    const claim = await sb.from('payment_reminders_sent').insert({ payment_list_id: r.list_id, due_date: r.due_date, recipient: r.teacher_email })
    if (claim.error) { if (claim.error.code === '23505') out.skipped++; else out.failed.push({ list: r.list_id, error: claim.error.message }); continue }
    // 2) enviar
    const { html, text } = buildEmail({ title: r.title, dueDate: r.due_date, names: r.pending_names, appUrl })
    let ok = false, detail = ''
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: Deno.env.get('MAIL_FROM_NAME') || 'ClassPay', email: from }, to: [{ email: r.teacher_email, name: r.teacher_name || undefined }],
          subject: `¡Quedan 3 días! Actividad: ${r.title}`, htmlContent: html, textContent: text }),
      })
      ok = res.ok; if (!ok) detail = `Brevo ${res.status}: ${await res.text()}`
    } catch (e) { detail = String(e) }
    if (ok) out.sent++
    else { // liberar la reserva para que la siguiente ejecución lo reintente
      await sb.from('payment_reminders_sent').delete().eq('payment_list_id', r.list_id).eq('due_date', r.due_date)
      out.failed.push({ list: r.list_id, error: detail })
    }
  }
  return new Response(JSON.stringify(out), { status: out.failed.length ? 207 : 200, headers: { 'content-type': 'application/json' } })
})

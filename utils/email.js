const nodemailer = require("nodemailer");

// Configuração de transporte para o Nodemailer, permitindo que a aplicação envie emails através de um servidor SMTP
const criarTransporte = () => nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Caracteres especiais
const escaparHtml = (valor) => String(valor).replace(/[&<>"']/g, (caractere) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[caractere]);

const html = ({ nome, codigo }) =>
`<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Confirma o teu email</title>
</head>
<body style="margin:0;padding:0;background:#F1EEE6;font-family:'Source Sans 3','Helvetica Neue',Arial,sans-serif;color:#1F2A37;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F1EEE6" style="background:#F1EEE6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="width:100%;max-width:560px;background:#FFFFFF;border:1px solid #DEDAD0;border-radius:20px;overflow:hidden;">
          <tr>
            <td bgcolor="#F2B000" style="background:#F2B000;padding:26px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="48" height="48" bgcolor="#1F2A37" align="center" valign="middle" style="width:48px;height:48px;background:#1F2A37;border-radius:14px;color:#F2B000;font-size:20px;font-weight:700;letter-spacing:-0.5px;">CV</td>
                  <td valign="middle" style="padding-left:14px;">
                    <p style="margin:0;font-size:21px;font-weight:700;line-height:1.2;color:#1F2A37;">CampusVoice</p>
                    <p style="margin:0;font-size:13px;line-height:1.4;color:#4D3600;">A voz da comunidade da ESTG.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px 30px;">
              <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#A87700;">Confirmação de email</p>
              <h1 style="margin:12px 0 16px;font-size:26px;line-height:1.25;font-weight:700;color:#1F2A37;">Confirma o teu email</h1>
              <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#3D4D61;">Olá ${escaparHtml(nome)},</p>
              <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#3D4D61;">Falta só um passo para começares a participar no CampusVoice. Insere este código na app para confirmares a tua conta:</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFF8E1" style="background:#FFF8E1;border:1px solid #FFEDB3;border-radius:14px;">
                <tr>
                  <td align="center" bgcolor="#FFF8E1" style="padding:22px 16px 24px;">
                    <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#A87700;">Código de confirmação</p>
                    <p style="margin:0;font-size:36px;line-height:1.2;font-weight:700;letter-spacing:8px;color:#1F2A37;">${codigo}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#56677D;">Este código é pessoal. Se não criaste conta no CampusVoice, podes ignorar este email.</p>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #DEDAD0;padding:20px 32px 24px;">
              <p style="margin:0;font-size:13px;font-weight:600;line-height:1.5;color:#1F2A37;">CampusVoice</p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#77736A;">A voz da comunidade da ESTG.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

// Com SMTP_DISABLED=true (desenvolvimento e testes) não se envia nada: o código fica no log da API
const smtpDesligado = () => process.env.SMTP_DISABLED === "true";

// Com EMAIL_CONFIRMATION_DISABLED=true (ex.: Render gratuito, sem SMTP) as contas ficam logo confirmadas
// e não há recuperação de password por email
const confirmacaoEmailDesligada = () => process.env.EMAIL_CONFIRMATION_DISABLED === "true";

const enviarCodigoConfirmacao = async ({ destino, nome = "estudante", codigo }) => {
  if (smtpDesligado()) {
    console.log(`[SMTP desligado] Código de confirmação para ${destino}: ${codigo}`);
    return;
  }

  await criarTransporte().sendMail({
    from: process.env.MAIL_FROM,
    to: destino,
    subject: "Confirma a tua conta no CampusVoice",
    html: html({ nome, codigo }),
  });
};

const enviarCodigoRecuperacao = async ({ destino, nome = "estudante", codigo }) => {
  if (smtpDesligado()) {
    console.log(`[SMTP desligado] Código de recuperação para ${destino}: ${codigo}`);
    return;
  }

  await criarTransporte().sendMail({
    from: process.env.MAIL_FROM,
    to: destino,
    subject: "Recupera a tua password do CampusVoice",
    html: `<!DOCTYPE html>
<html lang="pt-PT">
<head><meta charset="utf-8"><title>Recuperar password</title></head>
<body style="font-family:Arial,sans-serif;color:#1F2A37;background:#F1EEE6;padding:32px 16px;">
  <main style="max-width:560px;margin:0 auto;background:#FFFFFF;padding:32px;border-radius:20px;">
    <p style="font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#A87700;">Recuperação de conta</p>
    <h1 style="font-size:26px;">Recupera a tua password</h1>
    <p>Olá ${escaparHtml(nome)},</p>
    <p>Insere este código na app para definires uma nova password. O código é válido durante 10 minutos:</p>
    <p style="padding:20px;text-align:center;background:#FFF8E1;border-radius:14px;font-size:36px;font-weight:700;letter-spacing:8px;">${codigo}</p>
    <p style="font-size:14px;color:#56677D;">Se não pediste a recuperação da password, podes ignorar este email.</p>
    <p style="font-size:13px;font-weight:600;">CampusVoice</p>
  </main>
</body>
</html>`,
  });
};

module.exports = { enviarCodigoConfirmacao, enviarCodigoRecuperacao, confirmacaoEmailDesligada };
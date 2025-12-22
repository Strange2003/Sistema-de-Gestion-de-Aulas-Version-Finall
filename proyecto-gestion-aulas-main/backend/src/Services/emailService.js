const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');

// ======================================================
// CONFIGURAR TRANSPORTER
// ======================================================
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Verificar conexión
transporter.verify((error) => {
    if (error) {
        console.error('Error al conectar con el servidor de email:', error);
    } else {
        console.log('✓ Servidor de email listo para enviar mensajes');
    }
});

// ======================================================
// EMAIL CONFIRMACIÓN RESERVA (CON QR)
// ======================================================
const enviarEmailReserva = async (reservaData) => {
    try {
        const {
            usuario_email,
            usuario_nombre,
            aula_nombre,
            aula_modulo,
            fecha,
            hora_inicio,
            hora_fin,
            curso,
            grupo_whatsapp,
            qr_url
        } = reservaData;

        const attachments = [];

        // =========================
        // ADJUNTAR QR (SI EXISTE)
        // =========================
        if (qr_url) {
            const rutaQR = path.join(__dirname, '../../public', qr_url);

            if (fs.existsSync(rutaQR)) {
                attachments.push({
                    filename: 'qr_reserva.png',
                    path: rutaQR,
                    cid: 'qrreserva'
                });
            } else {
                console.warn('QR no encontrado para adjuntar:', rutaQR);
            }
        }

        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: usuario_email,
            subject: `Confirmación de Reserva - ${aula_nombre}`,
            attachments,
            html: `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; color: #333; }
    .container { max-width: 600px; margin: auto; padding: 20px; }
    .header { background: linear-gradient(135deg,#667eea,#764ba2); color: white; padding: 25px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { background: #f9f9f9; padding: 25px; border-radius: 0 0 10px 10px; }
    .box { background: white; padding: 15px; border-radius: 8px; margin: 15px 0; }
    .box p { margin: 6px 0; }
    .footer { text-align: center; font-size: 12px; color: #999; margin-top: 20px; }
    img { max-width: 220px; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>✅ Reserva Confirmada</h2>
    </div>
    <div class="content">
      <p>Hola <strong>${usuario_nombre}</strong>,</p>
      <p>Tu reserva fue registrada exitosamente con la siguiente información:</p>

      <div class="box">
        <p><strong>🏫 Aula:</strong> ${aula_nombre} - ${aula_modulo}</p>
        <p><strong>📘 Curso:</strong> ${curso}</p>
        <p><strong>📅 Fecha:</strong> ${formatearFechaEmail(fecha)}</p>
        <p><strong>🕐 Horario:</strong> ${hora_inicio.substring(0,5)} - ${hora_fin.substring(0,5)}</p>
        ${grupo_whatsapp ? `<p><strong>💬 WhatsApp:</strong> <a href="${grupo_whatsapp}">Unirse al grupo</a></p>` : ''}
      </div>

      ${qr_url ? `
        <p><strong>📎 Código QR de tu reserva:</strong></p>
        <img src="cid:qrreserva" alt="QR Reserva">
      ` : ''}

      <div class="footer">
        <p>Este es un correo automático, por favor no responder.</p>
        <p>Sistema de Gestión de Aulas © 2025</p>
      </div>
    </div>
  </div>
</body>
</html>
`
        };

        await transporter.sendMail(mailOptions);
        console.log('✓ Email de confirmación enviado');
        return { success: true };

    } catch (error) {
        console.error('Error al enviar email:', error);
        return { success: false, error: error.message };
    }
};

// ======================================================
// EMAIL CANCELACIÓN
// ======================================================
const enviarEmailCancelacion = async (reservaData) => {
    try {
        const {
            usuario_email,
            usuario_nombre,
            aula_nombre,
            fecha,
            hora_inicio,
            curso
        } = reservaData;

        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: usuario_email,
            subject: `Reserva Cancelada - ${aula_nombre}`,
            html: `
<!DOCTYPE html>
<html>
<body style="font-family: Arial;">
  <p>Hola <strong>${usuario_nombre}</strong>,</p>
  <p>Tu reserva ha sido cancelada.</p>
  <ul>
    <li><strong>Aula:</strong> ${aula_nombre}</li>
    <li><strong>Curso:</strong> ${curso}</li>
    <li><strong>Fecha:</strong> ${formatearFechaEmail(fecha)}</li>
    <li><strong>Hora:</strong> ${hora_inicio.substring(0,5)}</li>
  </ul>
  <p>Sistema de Gestión de Aulas © 2025</p>
</body>
</html>
`
        };

        await transporter.sendMail(mailOptions);
        console.log('✓ Email de cancelación enviado');
        return { success: true };

    } catch (error) {
        console.error('Error al enviar email de cancelación:', error);
        return { success: false, error: error.message };
    }
};

// ======================================================
// FORMATEAR FECHA
// ======================================================
function formatearFechaEmail(fecha) {
    const date = new Date(fecha + 'T00:00:00');
    return date.toLocaleDateString('es-ES', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

module.exports = {
    enviarEmailReserva,
    enviarEmailCancelacion
};

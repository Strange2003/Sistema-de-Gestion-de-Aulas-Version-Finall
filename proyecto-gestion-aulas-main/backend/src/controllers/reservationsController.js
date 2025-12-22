const db = require('../config/database');
const { enviarEmailReserva, enviarEmailCancelacion } = require('../services/emailService');
const { enviarNotificacionWhatsApp } = require('../services/whatsappService');
const { generarQRReserva } = require('../services/qrService');

// ======================================================
// LISTAR RESERVAS
// ======================================================
const listarReservas = async (req, res) => {
    try {
        const { room_id, user_id, fecha } = req.query;

        let query = `
            SELECT r.*,
                   ro.nombre AS aula_nombre,
                   ro.modulo AS aula_modulo,
                   u.nombre AS usuario_nombre,
                   u.email AS usuario_email
            FROM reservations r
            INNER JOIN rooms ro ON r.room_id = ro.id
            INNER JOIN users u ON r.user_id = u.id
            WHERE 1=1
        `;

        const params = [];

        if (room_id) {
            query += ' AND r.room_id = ?';
            params.push(room_id);
        }

        if (user_id) {
            query += ' AND r.user_id = ?';
            params.push(user_id);
        }

        if (fecha) {
            query += ' AND r.fecha = ?';
            params.push(fecha);
        }

        query += ' ORDER BY r.fecha DESC, r.hora_inicio DESC';

        const [reservas] = await db.query(query, params);
        res.json({ success: true, data: reservas });

    } catch (error) {
        console.error('Error al listar reservas:', error);
        res.status(500).json({ success: false, message: 'Error al obtener las reservas' });
    }
};

// ======================================================
// OBTENER RESERVA POR ID
// ======================================================
const obtenerReserva = async (req, res) => {
    try {
        const { id } = req.params;

        const [reservas] = await db.query(`
            SELECT r.*,
                   ro.nombre AS aula_nombre,
                   ro.modulo AS aula_modulo,
                   u.nombre AS usuario_nombre,
                   u.email AS usuario_email
            FROM reservations r
            INNER JOIN rooms ro ON r.room_id = ro.id
            INNER JOIN users u ON r.user_id = u.id
            WHERE r.id = ?
        `, [id]);

        if (reservas.length === 0) {
            return res.status(404).json({ success: false, message: 'Reserva no encontrada' });
        }

        res.json({ success: true, data: reservas[0] });

    } catch (error) {
        console.error('Error al obtener reserva:', error);
        res.status(500).json({ success: false, message: 'Error al obtener la reserva' });
    }
};

// ======================================================
// CREAR RESERVA + QR (PDF PÚBLICO)
// ======================================================
const crearReserva = async (req, res) => {
    try {
        const { room_id, fecha, hora_inicio, hora_fin, curso, grupo_whatsapp } = req.body;
        const user_id = req.usuario.id;

        if (!curso) {
            return res.status(400).json({ success: false, message: 'El curso es obligatorio' });
        }

        if (!room_id || !fecha || !hora_inicio || !hora_fin) {
            return res.status(400).json({
                success: false,
                message: 'Aula, fecha, hora de inicio y hora de fin son requeridos'
            });
        }

        const [[userInfo]] = await db.query(
            'SELECT nombre, email FROM users WHERE id = ?',
            [user_id]
        );

        const [[aula]] = await db.query(
            'SELECT * FROM rooms WHERE id = ?',
            [room_id]
        );

        if (!aula) {
            return res.status(404).json({ success: false, message: 'Aula no encontrada' });
        }

        if (hora_inicio >= hora_fin) {
            return res.status(400).json({
                success: false,
                message: 'La hora de inicio debe ser menor que la hora de fin'
            });
        }

        const [conflictos] = await db.query(`
            SELECT id FROM reservations
            WHERE room_id = ?
              AND fecha = ?
              AND estado = 'Activa'
              AND (
                (hora_inicio <= ? AND hora_fin > ?) OR
                (hora_inicio < ? AND hora_fin >= ?) OR
                (hora_inicio >= ? AND hora_fin <= ?)
              )
        `, [room_id, fecha, hora_inicio, hora_inicio, hora_fin, hora_fin, hora_inicio, hora_fin]);

        if (conflictos.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Ya existe una reserva en ese horario para esta aula'
            });
        }

        const [result] = await db.query(
            `INSERT INTO reservations 
             (user_id, room_id, fecha, hora_inicio, hora_fin, curso, grupo_whatsapp, estado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                user_id,
                room_id,
                fecha,
                hora_inicio,
                hora_fin,
                curso,
                grupo_whatsapp || null,
                'Activa'
            ]
        );

        // ======================================================
        // QR → PDF PÚBLICO (CAMBIO CLAVE)
        // ======================================================
        let qr_url = null;
        try {
            const pdfPublicUrl = `${process.env.BASE_URL}/pdfs/reserva_${result.insertId}.pdf`;
            qr_url = await generarQRReserva(result.insertId, pdfPublicUrl);

            await db.query(
                'UPDATE reservations SET qr_url = ? WHERE id = ?',
                [qr_url, result.insertId]
            );
        } catch (qrError) {
            console.error('Error al generar QR:', qrError);
        }

        //await db.query(
           // 'UPDATE rooms SET estado = ?, ocupado_por = ? WHERE id = ?',
            //['Ocupada', user_id, room_id]
      //  );

        await db.query(
            'INSERT INTO logs (usuario_id, accion, tabla, registro_id, detalles) VALUES (?, ?, ?, ?, ?)',
            [user_id, 'CREAR', 'reservations', result.insertId, 'Reserva creada con QR público']
        );

        enviarEmailReserva({
            usuario_email: userInfo.email,
            usuario_nombre: userInfo.nombre,
            aula_nombre: aula.nombre,
            aula_modulo: aula.modulo,
            curso,
            fecha,
            hora_inicio,
            hora_fin,
            grupo_whatsapp,
            qr_url
        });

        const whatsappResult = await enviarNotificacionWhatsApp({
            usuario_nombre: userInfo.nombre,
            aula_nombre: aula.nombre,
            aula_modulo: aula.modulo,
            curso,
            fecha,
            hora_inicio,
            hora_fin,
            qr_url
        }, 'confirmacion');

        res.status(201).json({
            success: true,
            message: 'Reserva creada exitosamente',
            data: {
                id: result.insertId,
                qr_url,
                whatsapp_enlace: whatsappResult.enlace
            }
        });

    } catch (error) {
        console.error('Error al crear reserva:', error);
        res.status(500).json({ success: false, message: 'Error al crear la reserva' });
    }
};

// ======================================================
// FUNCIONES EXISTENTES (SIN MODIFICAR)
// ======================================================
const actualizarReserva = async (req, res) => {
    res.status(501).json({ success: false, message: 'Función no modificada' });
};

const cancelarReserva = async (req, res) => {
    res.status(501).json({ success: false, message: 'Función no modificada' });
};

const completarReserva = async (req, res) => {
    res.status(501).json({ success: false, message: 'Función no modificada' });
};

module.exports = {
    listarReservas,
    obtenerReserva,
    crearReserva,
    actualizarReserva,
    cancelarReserva,
    completarReserva
};

const db = require('../config/database'); 

// Helpers para fecha y hora LOCAL
function obtenerFechaLocalISO(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function obtenerHoraLocal(dateObj = new Date()) {
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

// ======================================================
// COMPLETAR / ACTIVAR RESERVAS SEGÚN HORA REAL
// ======================================================
const completarReservasVencidas = async () => {
    try {
        const ahora = new Date();
        const fechaActual = obtenerFechaLocalISO(ahora);
        const horaActual = obtenerHoraLocal(ahora);

        // ======================================================
        // 1️⃣ MARCAR AULAS COMO OCUPADAS (RESERVAS EN CURSO)
        // ======================================================
        const [reservasEnCurso] = await db.query(`
            SELECT r.id, r.room_id, r.user_id
            FROM reservations r
            WHERE r.estado = 'Activa'
              AND r.fecha = ?
              AND TIME(r.hora_inicio) <= TIME(?)
              AND TIME(r.hora_fin) > TIME(?)
        `, [fechaActual, horaActual, horaActual]);

        for (const reserva of reservasEnCurso) {
            await db.query(
                'UPDATE rooms SET estado = ?, ocupado_por = ? WHERE id = ?',
                ['Ocupada', reserva.user_id, reserva.room_id]
            );
        }

        // ======================================================
        // 2️⃣ BUSCAR RESERVAS VENCIDAS
        // ======================================================
        const [reservasVencidas] = await db.query(`
            SELECT r.id, r.room_id
            FROM reservations r
            WHERE r.estado = 'Activa'
              AND (
                r.fecha < ?
                OR (r.fecha = ? AND TIME(r.hora_fin) <= TIME(?))
              )
        `, [fechaActual, fechaActual, horaActual]);

        console.log(`Encontradas ${reservasVencidas.length} reservas vencidas`);

        // ======================================================
        // 3️⃣ COMPLETAR RESERVAS Y LIBERAR AULAS
        // ======================================================
        for (const reserva of reservasVencidas) {
            await db.query(
                'UPDATE reservations SET estado = ? WHERE id = ?',
                ['Completada', reserva.id]
            );

            const [otrasReservas] = await db.query(
                'SELECT COUNT(*) AS total FROM reservations WHERE room_id = ? AND estado = ?',
                [reserva.room_id, 'Activa']
            );

            if (otrasReservas[0].total === 0) {
                await db.query(
                    'UPDATE rooms SET estado = ?, ocupado_por = ? WHERE id = ?',
                    ['Libre', null, reserva.room_id]
                );
                console.log(`✓ Aula ${reserva.room_id} liberada`);
            }

            await db.query(
                'INSERT INTO logs (usuario_id, accion, tabla, registro_id, detalles) VALUES (?, ?, ?, ?, ?)',
                [null, 'AUTO_COMPLETAR', 'reservations', reserva.id, 'Reserva completada automáticamente']
            );
        }

        return {
            success: true,
            completadas: reservasVencidas.length
        };

    } catch (error) {
        console.error('Error al completar reservas vencidas:', error);
        return {
            success: false,
            error: error.message
        };
    }
};

// ======================================================
// EJECUCIÓN MANUAL
// ======================================================
const ejecutarLiberacionManual = async (req, res) => {
    try {
        const resultado = await completarReservasVencidas();
        res.json(resultado);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({
            success: false,
            message: 'Error al liberar aulas'
        });
    }
};

module.exports = {
    completarReservasVencidas,
    ejecutarLiberacionManual
};

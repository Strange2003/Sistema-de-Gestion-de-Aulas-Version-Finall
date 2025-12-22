const express = require('express');
const router = express.Router();
const {
    listarReservas,
    obtenerReserva,
    crearReserva,
    actualizarReserva,
    cancelarReserva,
    completarReserva
} = require('../controllers/reservationsController');
const { verificarToken, esAdmin } = require('../middleware/authMiddleware');

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Rutas públicas (usuarios autenticados)
router.get('/', listarReservas);
router.get('/:id', obtenerReserva);
router.post('/', crearReserva);
router.put('/:id', actualizarReserva);
router.patch('/:id/cancelar', cancelarReserva);

// Solo admin puede completar reservas
router.patch('/:id/completar', esAdmin, completarReserva);
router.get('/qr/reserva/:id', async (req, res) => {
    const { id } = req.params;

    const [[reserva]] = await db.query(`
        SELECT r.*, ro.nombre AS aula_nombre, ro.modulo
        FROM reservations r
        JOIN rooms ro ON r.room_id = ro.id
        WHERE r.id = ?
    `, [id]);

    if (!reserva) {
        return res.status(404).send('Reserva no encontrada');
    }

    res.send(`
        <html>
        <head>
            <title>Reserva #${id}</title>
            <style>
                body { font-family: Arial; background:#f4f6fa; }
                .card {
                    max-width:500px;
                    margin:50px auto;
                    background:white;
                    padding:30px;
                    border-radius:12px;
                    box-shadow:0 10px 25px rgba(0,0,0,.15);
                }
                h2 { color:#667eea; }
            </style>
        </head>
        <body>
            <div class="card">
                <h2>📘 Detalle de Reserva</h2>
                <p><strong>Aula:</strong> ${reserva.aula_nombre}</p>
                <p><strong>Curso:</strong> ${reserva.curso}</p>
                <p><strong>Fecha:</strong> ${reserva.fecha}</p>
                <p><strong>Horario:</strong> ${reserva.hora_inicio} - ${reserva.hora_fin}</p>
                <p><strong>Estado:</strong> ${reserva.estado}</p>
            </div>
        </body>
        </html>
    `);
});


module.exports = router;
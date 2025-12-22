const jwt = require('jsonwebtoken');

// Middleware para verificar token
const verificarToken = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Token no proporcionado'
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.usuario = decoded;

        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Token inválido o expirado'
        });
    }
};

// Middleware para verificar rol de administrador
const esAdmin = (req, res, next) => {
    if (req.usuario.rol !== 'ADMIN') {
        return res.status(403).json({
            success: false,
            message: 'Acceso denegado. Solo administradores.'
        });
    }
    next();
};

// NUEVO MIDDLEWARE → permite cambiar estado a ADMIN o USUARIO
const puedeCambiarEstado = (req, res, next) => {
    if (!req.usuario || !['ADMIN', 'USUARIO'].includes(req.usuario.rol)) {
        return res.status(403).json({
            success: false,
            message: 'Acceso denegado. Solo usuarios autorizados.'
        });
    }
    next();
};

// Middleware para registrar actividad en logs
const registrarActividad = async (accion, entidad, entidad_id, detalle) => {
    try {
        const db = require('../config/database');

        await db.query(
            'INSERT INTO logs (usuario_id, accion, tabla, registro_id, detalles, ip) VALUES (?, ?, ?, ?, ?, ?)',
            [null, accion, entidad, entidad_id, detalle, 'localhost']
        );
    } catch (error) {
        console.error('Error al registrar actividad:', error);
    }
};

module.exports = {
    verificarToken,
    esAdmin,
    puedeCambiarEstado,   // ← AGREGA ESTA EXPORTACIÓN
    registrarActividad
};

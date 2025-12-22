const db = require('../config/database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ======================================================
// CONFIGURAR MULTER
// ======================================================
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const dir = './uploads/damages';
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'damage-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        const filetypes = /jpeg|jpg|png|gif/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(
            path.extname(file.originalname).toLowerCase()
        );

        if (mimetype && extname) return cb(null, true);
        cb(new Error('Solo se permiten imágenes'));
    }
});

// ======================================================
// LISTAR DAÑOS
// ======================================================
const listarDanos = async (req, res) => {
    try {
        const { resource_id } = req.query;

        let query = `
            SELECT d.*,
                   r.tipo AS recurso_tipo,
                   r.codigo AS recurso_codigo,
                   ro.nombre AS aula_nombre,
                   ro.modulo AS aula_modulo,
                   u.nombre AS usuario_nombre,
                   u.email AS usuario_email
            FROM damages d
            INNER JOIN resources r ON d.resource_id = r.id
            INNER JOIN rooms ro ON r.aula_id = ro.id
            INNER JOIN users u ON d.user_id = u.id
            WHERE 1=1
        `;

        const params = [];

        if (resource_id) {
            query += ' AND d.resource_id = ?';
            params.push(resource_id);
        }

        query += ' ORDER BY d.creado_en DESC';

        const [danos] = await db.query(query, params);

        res.json({ success: true, data: danos });
    } catch (error) {
        console.error('Error al listar daños:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener los daños'
        });
    }
};

// ======================================================
// OBTENER DAÑO POR ID
// ======================================================
const obtenerDano = async (req, res) => {
    try {
        const { id } = req.params;

        const [danos] = await db.query(
            `
            SELECT d.*,
                   r.tipo AS recurso_tipo,
                   r.codigo AS recurso_codigo,
                   ro.nombre AS aula_nombre,
                   ro.modulo AS aula_modulo,
                   u.nombre AS usuario_nombre,
                   u.email AS usuario_email
            FROM damages d
            INNER JOIN resources r ON d.resource_id = r.id
            INNER JOIN rooms ro ON r.aula_id = ro.id
            INNER JOIN users u ON d.user_id = u.id
            WHERE d.id = ?
            `,
            [id]
        );

        if (danos.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Daño no encontrado'
            });
        }

        res.json({ success: true, data: danos[0] });
    } catch (error) {
        console.error('Error al obtener daño:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener el daño'
        });
    }
};

// ======================================================
// CREAR DAÑO
// ======================================================
const crearDano = async (req, res) => {
    try {
        const { resource_id, descripcion } = req.body;
        const user_id = req.usuario.id;
        const foto_url = req.file
            ? `/uploads/damages/${req.file.filename}`
            : null;

        if (!resource_id || !descripcion) {
            return res.status(400).json({
                success: false,
                message: 'Recurso y descripción son requeridos'
            });
        }

        const [recursoExiste] = await db.query(
            'SELECT * FROM resources WHERE id = ?',
            [resource_id]
        );

        if (recursoExiste.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Recurso no encontrado'
            });
        }

        const [result] = await db.query(
            `
            INSERT INTO damages (resource_id, user_id, descripcion, foto_url, estado)
            VALUES (?, ?, ?, ?, 'Activo')
            `,
            [resource_id, user_id, descripcion, foto_url]
        );

        await db.query(
            'UPDATE resources SET estado = ? WHERE id = ?',
            ['Dañado', resource_id]
        );

        await db.query(
            `
            INSERT INTO logs (usuario_id, accion, tabla, registro_id, detalles)
            VALUES (?, ?, ?, ?, ?)
            `,
            [user_id, 'REPORTAR_DAÑO', 'damages', result.insertId, 'Daño reportado']
        );

        res.status(201).json({
            success: true,
            message: 'Daño reportado exitosamente'
        });
    } catch (error) {
        console.error('Error al crear daño:', error);
        res.status(500).json({
            success: false,
            message: 'Error al reportar el daño'
        });
    }
};

// ======================================================
// REPARAR DAÑO
// ======================================================
const eliminarDano = async (req, res) => {
    try {
        const { id } = req.params;
        const { descripcion_reparacion } = req.body;

        if (!descripcion_reparacion) {
            return res.status(400).json({
                success: false,
                message: 'Debes indicar qué se reparó'
            });
        }

        const [dano] = await db.query(
            'SELECT * FROM damages WHERE id = ?',
            [id]
        );

        if (dano.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Daño no encontrado'
            });
        }

        await db.query(
            `
            UPDATE damages
            SET estado = 'Reparado',
                descripcion_reparacion = ?,
                reparado_en = NOW()
            WHERE id = ?
            `,
            [descripcion_reparacion, id]
        );

        await db.query(
            `
            INSERT INTO logs (usuario_id, accion, tabla, registro_id, detalles)
            VALUES (?, ?, ?, ?, ?)
            `,
            [req.usuario.id, 'REPARAR', 'damages', id, descripcion_reparacion]
        );

        res.json({
            success: true,
            message: 'Daño marcado como reparado'
        });
    } catch (error) {
        console.error('Error al reparar daño:', error);
        res.status(500).json({
            success: false,
            message: 'Error al reparar el daño'
        });
    }
};

module.exports = {
    listarDanos,
    obtenerDano,
    crearDano,
    eliminarDano,
    upload
};

const express = require('express');
const router = express.Router();
const {
    listarDanos,
    obtenerDano,
    crearDano,
    eliminarDano,
    upload
} = require('../controllers/damagesController');
const { verificarToken, esAdmin } = require('../middleware/authMiddleware');

// Todas las rutas requieren autenticación
router.use(verificarToken);

// Rutas públicas (usuarios autenticados)
router.get('/', listarDanos);
router.get('/:id', obtenerDano);
router.post('/', upload.single('foto'), crearDano);

router.patch('/:id/reparar', esAdmin, eliminarDano);

module.exports = router;

const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const roomsRoutes = require('./routes/roomsRoutes');
const usersRoutes = require('./routes/usersRoutes');
const resourcesRoutes = require('./routes/resourcesRoutes');
const reservationsRoutes = require('./routes/reservationsRoutes');
const damagesRoutes = require('./routes/damagesRoutes');
const logsRoutes = require('./routes/logsRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const schedulerRoutes = require('./routes/schedulerRoutes');
const { completarReservasVencidas } = require('./controllers/schedulerController');

const app = express();

// =========================
// Middlewares
// =========================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =========================
// Archivos estáticos
// =========================
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/qr', express.static(path.join(__dirname, '../public/qr')));
app.use('/pdfs', express.static(path.join(__dirname, '../public/pdfs')));
app.use(express.static(path.join(__dirname, '../../frontend')));

console.log('__dirname:', __dirname);
console.log('Ruta uploads:', path.join(__dirname, '../uploads'));
console.log('Ruta QR:', path.join(__dirname, '../public/qr'));
console.log('Ruta PDFs:', path.join(__dirname, '../public/pdfs'));

// =========================
// Rutas API
// =========================
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/resources', resourcesRoutes);
app.use('/api/reservations', reservationsRoutes);
app.use('/api/damages', damagesRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/scheduler', schedulerRoutes);

// =========================
// Ruta de prueba
// =========================
app.get('/api/health', (req, res) => {
    res.json({ message: 'API funcionando correctamente' });
});

// =========================
// Scheduler
// =========================
cron.schedule('*/1 * * * *', async () => {
    console.log('Ejecutando revisión de reservas vencidas...');
    await completarReservasVencidas();
});

// =========================
// Servidor
// =========================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
    console.log('Scheduler de liberación de aulas activo (cada minuto)');
});

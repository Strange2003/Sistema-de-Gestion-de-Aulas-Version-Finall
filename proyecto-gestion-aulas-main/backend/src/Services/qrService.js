const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

const generarQRReserva = async (reservaId, textoQR) => {
    try {
        const qrDir = path.join(__dirname, '../../public/qr');

        // Crear carpeta si no existe
        if (!fs.existsSync(qrDir)) {
            fs.mkdirSync(qrDir, { recursive: true });
        }

        const fileName = `reserva_${reservaId}.png`;
        const filePath = path.join(qrDir, fileName);

        await QRCode.toFile(filePath, textoQR, {
            type: 'png',
            width: 300,
            margin: 2
        });

        // URL pública del QR
        return `/qr/${fileName}`;

    } catch (error) {
        console.error('Error al generar QR:', error);
        throw error;
    }
};

module.exports = {
    generarQRReserva
};

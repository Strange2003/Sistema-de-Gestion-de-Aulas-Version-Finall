const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const generarPDFReserva = async (id, data) => {
    const pdfPath = path.join(__dirname, '../../public/pdfs', `reserva_${id}.pdf`);
    const doc = new PDFDocument({ margin: 50 });

    doc.pipe(fs.createWriteStream(pdfPath));

    doc
        .fontSize(22)
        .fillColor('#667eea')
        .text('Sistema de Gestión de Aulas', { align: 'center' })
        .moveDown(1);

    doc
        .fontSize(16)
        .fillColor('#000')
        .text(`Reserva #${id}`, { align: 'center' })
        .moveDown(2);

    doc.fontSize(12)
        .text(`Aula: ${data.aula}`)
        .text(`Curso: ${data.curso}`)
        .text(`Instructor: ${data.instructor}`)
        .text(`Fecha: ${data.fecha}`)
        .text(`Horario: ${data.horario}`);

    doc.moveDown(2);
    doc.fontSize(10).text('Documento público generado automáticamente');

    doc.end();

    return `/pdfs/reserva_${id}.pdf`;
};

module.exports = { generarPDFReserva };

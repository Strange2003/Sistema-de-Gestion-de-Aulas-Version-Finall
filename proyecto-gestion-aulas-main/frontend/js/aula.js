const API_URL = 'http://localhost:3000/api';
let aulaActual = null;

// Verificar autenticación y cargar datos
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const usuario = JSON.parse(localStorage.getItem('usuario'));

    if (!token || !usuario) {
        window.location.href = 'index.html';
        return;
    }

    // Mostrar nombre de usuario
    document.getElementById('userName').textContent = usuario.nombre;

    // Ocultar menús si no es admin
    if (usuario.rol !== 'ADMIN') {
        const menuUsuarios = document.getElementById('menuUsuarios');
        const menuLogs = document.getElementById('menuLogs');
        if (menuUsuarios) menuUsuarios.style.display = 'none';
        if (menuLogs) menuLogs.style.display = 'none';
        document.getElementById('btnNuevoRecurso').style.display = 'none';
    }

    // Obtener ID del aula desde la URL
    const urlParams = new URLSearchParams(window.location.search);
    const aulaId = urlParams.get('id');

    if (!aulaId) {
        alert('ID de aula no válido');
        window.location.href = 'aulas.html';
        return;
    }

    // Cargar datos del aula
    await cargarAula(aulaId);

    // Event listeners
    document.getElementById('btnLogout').addEventListener('click', cerrarSesion);
    document.getElementById('btnDescargarQR').addEventListener('click', descargarQR);
});

// Cargar datos del aula
async function cargarAula(id) {
    try {
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/rooms/${id}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (data.success) {
            aulaActual = data.data;
            mostrarAula(aulaActual);
        } else {
            alert('Error al cargar el aula');
            window.location.href = 'aulas.html';
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al cargar el aula');
    }
}

// Mostrar información del aula
function mostrarAula(aula) {
    document.getElementById('aulaNombre').textContent = aula.nombre;
    document.getElementById('aulaModulo').textContent = aula.modulo;

    const estadoElement = document.getElementById('aulaEstado');
    estadoElement.textContent = aula.estado;
    estadoElement.className = `aula-status ${aula.estado.toLowerCase()}`;

    // Mostrar ocupado por si aplica
    if (aula.estado === 'Ocupada' && aula.ocupado_por_nombre) {
        document.getElementById('ocupadoContainer').style.display = 'block';
        document.getElementById('aulaOcupado').textContent =
            `${aula.ocupado_por_nombre} (${aula.ocupado_por_email})`;
    }

    // Mostrar QR
    if (aula.qr_url) {
        document.getElementById('aulaQR').src = aula.qr_url;
    } else {
        document.getElementById('aulaQR').style.display = 'none';
        document.getElementById('btnDescargarQR').style.display = 'none';
    }

    // Botón de reservas
    document.getElementById('reservasContainer').innerHTML = `
        <button class="btn-primary" onclick="window.location.href='reservas.html?aula=${aula.id}'">
            Ver Reservas del Aula
        </button>
    `;

    // Mostrar recursos agrupados por tipo
    mostrarRecursosPorTipo(aula.recursos || []);
}


/* =======================================================
   NUEVO SISTEMA DE BOTONES DESPLEGABLES PARA RECURSOS
========================================================= */

function mostrarRecursosPorTipo(recursos) {
    const container = document.getElementById("recursosContainer");
    const listaRecursos = document.getElementById("listaRecursos");

    if (recursos.length === 0) {
        container.innerHTML = '<p style="color: #666;">No hay recursos registrados para esta aula</p>';
        return;
    }

    // Agrupar recursos por tipo
    const grupos = {};
    recursos.forEach(r => {
        if (!grupos[r.tipo]) grupos[r.tipo] = [];
        grupos[r.tipo].push(r);
    });

    // Guardamos los datos agrupados globalmente
    window._recursosAgrupados = grupos;

    // Crear botones
    container.innerHTML = `
        ${Object.keys(grupos).map(tipo => `
            <button class="tipo-recurso-btn" onclick="toggleRecursos('${tipo}')">
                ${tipo} (${grupos[tipo].length})
            </button>
            <div id="lista-${tipo}" class="tipo-recurso-lista"></div>
        `).join('')}
    `;
}

// Expandir/ocultar lista al dar clic
function toggleRecursos(tipo) {
    const divLista = document.getElementById(`lista-${tipo}`);

    if (divLista.style.display === "block") {
        divLista.style.display = "none";
        return;
    }

    // Insertar contenido si está vacío
    const lista = window._recursosAgrupados[tipo];

    divLista.innerHTML = `
        ${lista.map(r => `
            <div class="tipo-recurso-item">
                <strong>Código:</strong> ${r.codigo}<br>
                <strong>Estado:</strong> ${r.estado}
            </div>
        `).join('')}
    `;

    divLista.style.display = "block";
}


/* =======================================================
                    FUNCIONES ADICIONALES
========================================================= */

function descargarQR() {
    if (aulaActual && aulaActual.qr_url) {
        const link = document.createElement('a');
        link.href = aulaActual.qr_url;
        link.download = `qr-${aulaActual.nombre}.png`;
        link.click();
    }
}

function cerrarSesion() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    window.location.href = 'index.html';
}

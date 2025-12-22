const API_URL = 'http://localhost:3000/api';
let danosData = [];
let recursosData = [];
let esAdmin = false;

// Verificar autenticación al cargar la página
document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const usuario = JSON.parse(localStorage.getItem('usuario'));

    if (!token || !usuario) {
        window.location.href = 'index.html';
        return;
    }

    esAdmin = usuario.rol === 'ADMIN';

    // Mostrar nombre de usuario
    const userNameEl = document.getElementById('userName');
    if (userNameEl) userNameEl.textContent = usuario.nombre;

    // Ocultar menú de usuarios y logs si no es admin
    if (!esAdmin) {
        const menuUsuarios = document.getElementById('menuUsuarios');
        const menuLogs = document.getElementById('menuLogs');

        if (menuUsuarios) menuUsuarios.style.display = 'none';
        if (menuLogs) menuLogs.style.display = 'none';
    }

    // Cargar datos
    await cargarRecursos();
    await cargarDanos();

    // Event listeners (blindados)
    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) btnLogout.addEventListener('click', cerrarSesion);

    const btnReportar = document.getElementById('btnReportarDano');
    if (btnReportar) btnReportar.addEventListener('click', abrirModalNuevo);

    const btnCancelar = document.getElementById('btnCancelar');
    if (btnCancelar) btnCancelar.addEventListener('click', cerrarModal);

    const btnCerrarDetalle = document.getElementById('btnCerrarDetalle');
    if (btnCerrarDetalle) btnCerrarDetalle.addEventListener('click', cerrarModalDetalle);

    const closeDetalle = document.getElementById('closeDetalle');
    if (closeDetalle) closeDetalle.addEventListener('click', cerrarModalDetalle);

    const closeModalDano = document.getElementById('closeModalDano');
    if (closeModalDano) closeModalDano.addEventListener('click', cerrarModal);

    const formDano = document.getElementById('formDano');
    if (formDano) formDano.addEventListener('submit', reportarDano);

    const buscarDano = document.getElementById('buscarDano');
    if (buscarDano) buscarDano.addEventListener('input', filtrarDanos);

    const foto = document.getElementById('foto');
    if (foto) foto.addEventListener('change', previsualizarImagen);
});

// =======================
// Cargar recursos
// =======================
async function cargarRecursos() {
    try {
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/resources`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (data.success) {
            recursosData = data.data;
            cargarSelectRecursos();
        }
    } catch (error) {
        console.error('Error:', error);
    }
}

// Cargar recursos en el select
function cargarSelectRecursos() {
    const select = document.getElementById('resourceId');
    if (!select) return;

    // evitar duplicados si recarga
    select.innerHTML = '<option value="">Seleccionar recurso...</option>';

    recursosData.forEach(recurso => {
        const option = document.createElement('option');
        option.value = recurso.id;
        option.textContent = `${recurso.tipo} - ${recurso.codigo} (${recurso.aula_nombre})`;
        select.appendChild(option);
    });
}

// =======================
// Cargar daños
// =======================
async function cargarDanos() {
    try {
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/damages`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (data.success) {
            danosData = data.data;
            mostrarDanos(danosData);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al cargar los daños');
    }
}

// =======================
// Mostrar daños (ordenado por secciones)
// =======================
function mostrarDanos(danos) {
    const gridActivos = document.getElementById('danosActivosGrid');
    const gridReparados = document.getElementById('danosReparadosGrid');

    if (!gridActivos || !gridReparados) return;

    const activos = danos
        .filter(d => (d.estado || 'Activo') === 'Activo')
        .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));

    const reparados = danos
        .filter(d => d.estado === 'Reparado')
        .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));

    gridActivos.innerHTML = activos.length
        ? activos.map(d => renderCardDano(d, false)).join('')
        : '<p>No hay daños activos 🎉</p>';

    gridReparados.innerHTML = reparados.length
        ? reparados.map(d => renderCardDano(d, true)).join('')
        : '<p>No hay daños reparados aún</p>';
}

function renderCardDano(dano, esReparado) {
    const fotoHtml = dano.foto_url
        ? `<img src="${API_URL.replace('/api', '')}${dano.foto_url}" alt="Foto del daño" class="foto-preview">`
        : '';

    const reparacionHtml = esReparado
        ? `<p class="descripcion"><strong>🛠 Reparación:</strong> ${dano.descripcion_reparacion || '-'}</p>`
        : '';

    const accionesAdmin = esAdmin && !esReparado
        ? `
            <div class="actions" onclick="event.stopPropagation()">
                <button class="btn-small btn-delete" onclick="eliminarDano(${dano.id})">Marcar reparado</button>
            </div>
          `
        : '';

    return `
        <div class="dano-card" onclick="verDetalle(${dano.id})">
            <h3>${dano.recurso_tipo} - ${dano.recurso_codigo}</h3>
            <div class="recurso-info">📍 ${dano.aula_nombre} - ${dano.aula_modulo}</div>
            ${fotoHtml}
            <p class="descripcion">${truncarTexto(dano.descripcion || '', 120)}</p>
            ${reparacionHtml}
            <p class="reportado-por">👤 Reportado por: ${dano.usuario_nombre}</p>
            <p class="fecha-reporte">📅 ${formatearFecha(dano.creado_en)}</p>
            ${accionesAdmin}
        </div>
    `;
}

// =======================
// Filtro
// =======================
function filtrarDanos() {
    const busquedaEl = document.getElementById('buscarDano');
    const busqueda = (busquedaEl ? busquedaEl.value : '').toLowerCase();

    let danosFiltrados = danosData;

    if (busqueda) {
        danosFiltrados = danosFiltrados.filter(d =>
            (d.recurso_tipo || '').toLowerCase().includes(busqueda) ||
            (d.recurso_codigo || '').toLowerCase().includes(busqueda) ||
            (d.descripcion || '').toLowerCase().includes(busqueda) ||
            (d.descripcion_reparacion || '').toLowerCase().includes(busqueda)
        );
    }

    mostrarDanos(danosFiltrados);
}

// =======================
// Modal reportar daño
// =======================
function abrirModalNuevo() {
    const form = document.getElementById('formDano');
    if (form) form.reset();

    const previewContainer = document.getElementById('previewContainer');
    if (previewContainer) previewContainer.style.display = 'none';

    const modal = document.getElementById('modalDano');
    if (modal) modal.style.display = 'block';
}

function previsualizarImagen(e) {
    const file = e.target.files[0];

    if (file) {
        const reader = new FileReader();
        reader.onload = function(ev) {
            const img = document.getElementById('previewImage');
            const cont = document.getElementById('previewContainer');
            if (img) img.src = ev.target.result;
            if (cont) cont.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        const cont = document.getElementById('previewContainer');
        if (cont) cont.style.display = 'none';
    }
}

// Reportar daño
async function reportarDano(e) {
    e.preventDefault();

    const resourceIdEl = document.getElementById('resourceId');
    const descripcionEl = document.getElementById('descripcion');

    const resource_id = resourceIdEl ? resourceIdEl.value : '';
    const descripcion = descripcionEl ? descripcionEl.value : '';

    if (!resource_id || !descripcion) {
        alert('Recurso y descripción son requeridos');
        return;
    }

    const formData = new FormData();
    formData.append('resource_id', resource_id);
    formData.append('descripcion', descripcion);

    const fotoInput = document.getElementById('foto');
    if (fotoInput && fotoInput.files[0]) {
        formData.append('foto', fotoInput.files[0]);
    }

    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`${API_URL}/damages`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
        });

        const data = await response.json();

        if (data.success) {
            alert(data.message);
            cerrarModal();
            await cargarDanos();
        } else {
            alert(data.message || 'Error al reportar el daño');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al reportar el daño');
    }
}

// =======================
// Detalle
// =======================
async function verDetalle(id) {
    try {
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/damages/${id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await response.json();

        if (data.success) {
            const dano = data.data;
            const detalleContent = document.getElementById('detalleContent');
            if (!detalleContent) return;

            detalleContent.innerHTML = `
                <div class="detalle-dano">
                    ${dano.foto_url ? `
                        <img src="${API_URL.replace('/api', '')}${dano.foto_url}" alt="Foto del daño" class="foto-grande">
                    ` : ''}
                    
                    <div class="info-section">
                        <h4>Información del Recurso</h4>
                        <div class="info-item"><label>Tipo:</label><span>${dano.recurso_tipo}</span></div>
                        <div class="info-item"><label>Código:</label><span>${dano.recurso_codigo}</span></div>
                        <div class="info-item"><label>Ubicación:</label><span>${dano.aula_nombre} - ${dano.aula_modulo}</span></div>
                    </div>
                    
                    <div class="descripcion-completa">
                        <h4>Descripción del Daño</h4>
                        <p>${dano.descripcion}</p>
                    </div>

                    ${dano.estado === 'Reparado' ? `
                        <div class="descripcion-completa">
                            <h4>Descripción de la Reparación</h4>
                            <p>${dano.descripcion_reparacion || '-'}</p>
                        </div>
                    ` : ''}
                    
                    <div class="info-section">
                        <h4>Información del Reporte</h4>
                        <div class="info-item"><label>Reportado por:</label><span>${dano.usuario_nombre} (${dano.usuario_email})</span></div>
                        <div class="info-item"><label>Fecha:</label><span>${formatearFecha(dano.creado_en)}</span></div>
                        <div class="info-item"><label>Estado:</label><span>${dano.estado || 'Activo'}</span></div>
                    </div>
                </div>
            `;

            const modalDetalle = document.getElementById('modalDetalle');
            if (modalDetalle) modalDetalle.style.display = 'block';
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al cargar el detalle');
    }
}

// =======================
// Marcar reparado (solo admin)
// =======================
async function eliminarDano(id) {
    const descripcion = prompt('Describe brevemente qué se reparó en este daño:');

    if (!descripcion) {
        alert('Debes ingresar una descripción de la reparación.');
        return;
    }

    try {
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/damages/${id}/reparar`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ descripcion_reparacion: descripcion })
        });

        const data = await response.json();

        if (data.success) {
            alert(data.message || 'Daño marcado como reparado');
            await cargarDanos();
        } else {
            alert(data.message || 'Error al reparar el daño');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error al reparar el daño');
    }
}

// =======================
// Utilidades
// =======================
function truncarTexto(texto, longitud) {
    if (!texto) return '';
    if (texto.length <= longitud) return texto;
    return texto.substring(0, longitud) + '...';
}

function formatearFecha(fecha) {
    const date = new Date(fecha);
    return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Cerrar modales
function cerrarModal() {
    const modal = document.getElementById('modalDano');
    if (modal) modal.style.display = 'none';
}

function cerrarModalDetalle() {
    const modal = document.getElementById('modalDetalle');
    if (modal) modal.style.display = 'none';
}

// Cerrar sesión
function cerrarSesion() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    window.location.href = 'index.html';
}

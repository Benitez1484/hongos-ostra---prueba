// js/clientes.js - ACTUALIZADO SIN TIPO
import { db, collection, addDoc, doc, updateDoc, deleteDoc } from './firebase-config.js';
import { cargarClientes, mostrarToast, verificarConexion, reintentarConexion } from './common.js';

let clientesGlobal = [];
let clientesFiltrados = [];

window.reintentarConexionManual = async function() {
    await reintentarConexion();
    await cargarTablaClientes();
};

document.addEventListener('DOMContentLoaded', async () => {
    const conectado = await verificarConexion();
    
    if (conectado) {
        await cargarTablaClientes();
        configurarEventos();
    } else {
        document.getElementById('clientesTable').innerHTML = 
            '<tr><td colspan="5" class="text-center" style="color: var(--color-danger);">❌ Error de conexión. Verifica tu configuración de Firebase.</td></tr>';
    }
});

function configurarEventos() {
    document.getElementById('btnNuevoCliente').addEventListener('click', abrirModalNuevo);
    document.getElementById('btnCerrarModal').addEventListener('click', cerrarModalNuevo);
    document.getElementById('btnCancelarCliente').addEventListener('click', cerrarModalNuevo);
    document.getElementById('btnGuardarCliente').addEventListener('click', guardarCliente);
    document.getElementById('btnCerrarModalEditar').addEventListener('click', cerrarModalEditar);
    document.getElementById('btnCancelarEditar').addEventListener('click', cerrarModalEditar);
    document.getElementById('btnActualizarCliente').addEventListener('click', actualizarCliente);
    document.getElementById('searchClientes').addEventListener('input', filtrarClientes);
}

async function cargarTablaClientes() {
    const tbody = document.getElementById('clientesTable');
    
    try {
        clientesGlobal = await cargarClientes();
        clientesFiltrados = [...clientesGlobal];
        
        document.getElementById('totalClientes').textContent = clientesGlobal.length;
        
        if (clientesGlobal.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No hay clientes registrados</td></tr>';
            return;
        }
        
        renderizarTabla(clientesGlobal);
        
    } catch (error) {
        console.error('Error al cargar clientes:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="color: var(--color-danger);">Error al cargar clientes</td></tr>';
        mostrarToast('Error al cargar clientes: ' + error.message, 'error');
    }
}

function renderizarTabla(clientes) {
    const tbody = document.getElementById('clientesTable');
    
    if (clientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">No se encontraron clientes</td></tr>';
        return;
    }
    
    tbody.innerHTML = clientes.map(cliente => `
        <tr>
            <td style="font-weight: 600;">${cliente.nombre || 'N/A'}</td>
            <td>${cliente.telefono || '-'}</td>
            <td>${cliente.email || '-'}</td>
            <td>${cliente.direccion || '-'}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="editarCliente('${cliente.id}')" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" onclick="eliminarCliente('${cliente.id}', '${escapeHtml(cliente.nombre)}')" title="Eliminar">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

function filtrarClientes() {
    const searchTerm = document.getElementById('searchClientes').value.toLowerCase();
    
    if (!searchTerm) {
        clientesFiltrados = [...clientesGlobal];
    } else {
        clientesFiltrados = clientesGlobal.filter(cliente =>
            (cliente.nombre?.toLowerCase().includes(searchTerm)) ||
            (cliente.telefono?.includes(searchTerm)) ||
            (cliente.email?.toLowerCase().includes(searchTerm))
        );
    }
    
    renderizarTabla(clientesFiltrados);
    document.getElementById('totalClientes').textContent = clientesFiltrados.length;
}

function abrirModalNuevo() {
    limpiarFormularioNuevo();
    document.getElementById('modalCliente').classList.add('active');
}

function cerrarModalNuevo() {
    document.getElementById('modalCliente').classList.remove('active');
    limpiarFormularioNuevo();
}

function limpiarFormularioNuevo() {
    document.getElementById('clienteNombre').value = '';
    document.getElementById('clienteTelefono').value = '';
    document.getElementById('clienteEmail').value = '';
    document.getElementById('clienteDireccion').value = '';
}

async function guardarCliente() {
    const nombre = document.getElementById('clienteNombre').value.trim();
    const telefono = document.getElementById('clienteTelefono').value.trim();
    const email = document.getElementById('clienteEmail').value.trim();
    const direccion = document.getElementById('clienteDireccion').value.trim();
    
    if (!nombre) {
        mostrarToast('El nombre del cliente es requerido', 'error');
        document.getElementById('clienteNombre').focus();
        return;
    }
    
    if (!telefono) {
        mostrarToast('El teléfono del cliente es requerido', 'error');
        document.getElementById('clienteTelefono').focus();
        return;
    }
    
    try {
        await addDoc(collection(db, "clientes"), {
            nombre: nombre,
            telefono: telefono,
            email: email,
            direccion: direccion,
            fechaRegistro: new Date()
        });
        
        mostrarToast('¡Cliente registrado exitosamente!', 'success');
        cerrarModalNuevo();
        await cargarTablaClientes();
        
    } catch (error) {
        console.error('Error al guardar cliente:', error);
        mostrarToast('Error al guardar el cliente: ' + error.message, 'error');
    }
}

window.editarCliente = function(id) {
    const cliente = clientesGlobal.find(c => c.id === id);
    if (!cliente) {
        mostrarToast('Cliente no encontrado', 'error');
        return;
    }
    
    document.getElementById('editClienteIdHidden').value = cliente.id;
    document.getElementById('editNombre').value = cliente.nombre || '';
    document.getElementById('editTelefono').value = cliente.telefono || '';
    document.getElementById('editEmail').value = cliente.email || '';
    document.getElementById('editDireccion').value = cliente.direccion || '';
    
    document.getElementById('modalEditarCliente').classList.add('active');
};

function cerrarModalEditar() {
    document.getElementById('modalEditarCliente').classList.remove('active');
}

async function actualizarCliente() {
    const clienteId = document.getElementById('editClienteIdHidden').value;
    const nombre = document.getElementById('editNombre').value.trim();
    const telefono = document.getElementById('editTelefono').value.trim();
    const email = document.getElementById('editEmail').value.trim();
    const direccion = document.getElementById('editDireccion').value.trim();
    
    if (!nombre) {
        mostrarToast('El nombre del cliente es requerido', 'error');
        document.getElementById('editNombre').focus();
        return;
    }
    
    if (!telefono) {
        mostrarToast('El teléfono del cliente es requerido', 'error');
        document.getElementById('editTelefono').focus();
        return;
    }
    
    try {
        const clienteRef = doc(db, 'clientes', clienteId);
        await updateDoc(clienteRef, {
            nombre: nombre,
            telefono: telefono,
            email: email,
            direccion: direccion,
            fechaModificacion: new Date()
        });
        
        mostrarToast('¡Cliente actualizado exitosamente!', 'success');
        cerrarModalEditar();
        await cargarTablaClientes();
        
    } catch (error) {
        console.error('Error al actualizar cliente:', error);
        mostrarToast('Error al actualizar el cliente: ' + error.message, 'error');
    }
}

window.eliminarCliente = async function(id, nombre) {
    const nombreDecodificado = nombre.replace(/&quot;/g, '"')
                                     .replace(/&#039;/g, "'")
                                     .replace(/&amp;/g, '&')
                                     .replace(/&lt;/g, '<')
                                     .replace(/&gt;/g, '>');
    
    const confirmar = confirm(
        `¿Estás seguro de eliminar al cliente "${nombreDecodificado}"?\n\n` +
        `⚠️ ADVERTENCIA: Esta acción no se puede deshacer.`
    );
    
    if (!confirmar) return;
    
    try {
        await deleteDoc(doc(db, 'clientes', id));
        mostrarToast('Cliente eliminado correctamente', 'success');
        await cargarTablaClientes();
        
    } catch (error) {
        console.error('Error al eliminar cliente:', error);
        mostrarToast('Error al eliminar el cliente: ' + error.message, 'error');
    }
};
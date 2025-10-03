// js/gestion-ventas.js - VERSIÓN COMPLETA CON GENERADOR DE RECIBOS
import { db, doc, updateDoc, deleteDoc } from './firebase-config.js';
import { cargarVentas, cargarClientes, formatearFecha, verificarConexion, reintentarConexion, mostrarToast } from './common.js';

let ventasGlobal = [];
let clientesGlobal = [];
let ventaActual = null;

// Configuración del negocio (PERSONALIZA ESTO)
const CONFIG_NEGOCIO = {
    nombre: "HONGOS OSTRAS",
    slogan: "Cultivando calidad, cosechando confianza",
    direccion: "Guatemala, Guatemala",
    telefono: "1234-5678",
    email: "info@hongosostras.com",
    logo: "🍄"
};

window.reintentarConexionManual = async function() {
    await reintentarConexion();
    await cargarDatos();
};

document.addEventListener('DOMContentLoaded', async () => {
    const conectado = await verificarConexion();
    
    if (conectado) {
        await cargarDatos();
        configurarEventos();
    } else {
        mostrarToast('Error de conexión. Verifica tu configuración de Firebase.', 'error');
    }
});

async function cargarDatos() {
    try {
        ventasGlobal = await cargarVentas();
        clientesGlobal = await cargarClientes();
        
        cargarTablaVentas(ventasGlobal);
        cargarSelectClientes();
        
        document.getElementById('totalVentas').textContent = ventasGlobal.length;
    } catch (error) {
        console.error('Error al cargar datos:', error);
        mostrarToast('Error al cargar datos: ' + error.message, 'error');
    }
}

function cargarSelectClientes() {
    const select = document.getElementById('editClienteId');
    select.innerHTML = '<option value="">Seleccionar cliente</option>';
    
    clientesGlobal.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = cliente.nombre;
        select.appendChild(option);
    });
}

function configurarEventos() {
    // Búsqueda y filtros
    document.getElementById('searchInput').addEventListener('input', aplicarFiltros);
    document.getElementById('btnFiltrar').addEventListener('click', aplicarFiltros);
    document.getElementById('btnLimpiar').addEventListener('click', limpiarFiltros);
    
    // Edición
    document.getElementById('btnGuardarEdicion').addEventListener('click', guardarEdicion);
    document.getElementById('btnEditarDesdeDetalle').addEventListener('click', () => {
        cerrarModal('modalDetalles');
        abrirModalEditar(ventaActual);
    });
    
    // Generar recibo
    document.getElementById('btnGenerarRecibo').addEventListener('click', () => {
        if (ventaActual) {
            generarReciboPDF(ventaActual);
        }
    });
    
    // Calcular totales al editar
    ['editCantidad', 'editPrecioUnitario', 'editDescuento'].forEach(id => {
        document.getElementById(id).addEventListener('input', calcularTotalesEdicion);
    });
    
    // Exportar
    document.getElementById('btnExportar').addEventListener('click', exportarVentas);
}

function cargarTablaVentas(ventas) {
    const tbody = document.getElementById('ventasTable');
    
    if (ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">No hay ventas registradas</td></tr>';
        return;
    }
    
    tbody.innerHTML = ventas.map(venta => `
        <tr>
            <td style="white-space: nowrap; font-size: 0.9rem;">${formatearFecha(venta.fecha)}</td>
            <td style="font-weight: 500;">${venta.clienteNombre || 'N/A'}</td>
            <td>${venta.tipoHongo || 'N/A'} <small style="color: var(--color-text-light);">(${venta.calidad || 'Estándar'})</small></td>
            <td>${parseFloat(venta.cantidad || 0).toFixed(2)} ${venta.unidadMedida || ''}</td>
            <td style="font-weight: 700; color: var(--color-success);">Q${parseFloat(venta.total || 0).toFixed(2)}</td>
            <td>${getEstadoBadge(venta.estadoPago)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-view" onclick="verDetalles('${venta.id}')" title="Ver detalles">
                        👁️
                    </button>
                    <button class="btn-icon btn-edit" onclick="editarVenta('${venta.id}')" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" onclick="eliminarVenta('${venta.id}', '${escapeHtml(venta.clienteNombre)}')" title="Eliminar">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function escapeHtml(text) {
    if (!text) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

function getEstadoBadge(estado) {
    const badges = {
        'Pagado': '<span class="badge badge-success">✅ Pagado</span>',
        'Pendiente': '<span class="badge badge-warning">⏳ Pendiente</span>',
        'Parcial': '<span class="badge badge-info">📊 Parcial</span>'
    };
    return badges[estado] || '<span class="badge">Sin estado</span>';
}

window.verDetalles = function(id) {
    const venta = ventasGlobal.find(v => v.id === id);
    if (!venta) return;
    
    ventaActual = venta;
    
    const html = `
        <div class="detail-section">
            <h4>📋 Información del Cliente</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <span class="detail-label">Cliente</span>
                    <span class="detail-value">${venta.clienteNombre || 'N/A'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Teléfono</span>
                    <span class="detail-value">${venta.clienteTelefono || 'No registrado'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Email</span>
                    <span class="detail-value">${venta.clienteEmail || 'No registrado'}</span>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>🍄 Información del Producto</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <span class="detail-label">Tipo de Hongo</span>
                    <span class="detail-value">${venta.tipoHongo || 'N/A'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Cantidad</span>
                    <span class="detail-value">${venta.cantidad || 0} ${venta.unidadMedida || ''}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Precio Unitario</span>
                    <span class="detail-value">Q${parseFloat(venta.precioUnitario || 0).toFixed(2)}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Calidad</span>
                    <span class="detail-value">${venta.calidad || 'Estándar'}</span>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>💰 Información de Pago</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <span class="detail-label">Método de Pago</span>
                    <span class="detail-value">${venta.metodoPago || 'N/A'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Estado</span>
                    <span class="detail-value">${getEstadoBadge(venta.estadoPago)}</span>
                </div>
                ${venta.numeroFactura ? `
                <div class="detail-item">
                    <span class="detail-label">Nº Factura</span>
                    <span class="detail-value">${venta.numeroFactura}</span>
                </div>` : ''}
                <div class="detail-item">
                    <span class="detail-label">Fecha</span>
                    <span class="detail-value">${formatearFecha(venta.fecha)}</span>
                </div>
            </div>
        </div>

        ${venta.notas ? `
        <div class="detail-section">
            <h4>📝 Notas</h4>
            <p style="margin: 0; color: var(--color-text);">${venta.notas}</p>
        </div>` : ''}

        <div class="detail-highlight">
            <div class="detail-highlight-label">TOTAL DE LA VENTA</div>
            <div class="detail-highlight-value">Q${parseFloat(venta.total || 0).toFixed(2)}</div>
            <div style="margin-top: 1rem; font-size: 0.9rem; color: var(--color-text-light);">
                Subtotal: Q${parseFloat(venta.subtotal || 0).toFixed(2)} | 
                Descuento: -Q${parseFloat(venta.descuentoAplicado || 0).toFixed(2)}
            </div>
        </div>
    `;
    
    document.getElementById('detallesContent').innerHTML = html;
    document.getElementById('modalDetalles').classList.add('active');
};

window.editarVenta = function(id) {
    const venta = ventasGlobal.find(v => v.id === id);
    if (!venta) return;
    
    abrirModalEditar(venta);
};

function abrirModalEditar(venta) {
    ventaActual = venta;
    
    document.getElementById('editVentaId').value = venta.id;
    document.getElementById('editClienteId').value = venta.clienteId || '';
    document.getElementById('clienteOriginal').textContent = venta.clienteNombre || 'N/A';
    document.getElementById('editTipoHongo').value = venta.tipoHongo || '';
    document.getElementById('editCalidad').value = venta.calidad || 'Estándar';
    document.getElementById('editCantidad').value = venta.cantidad || 0;
    document.getElementById('editUnidadMedida').value = venta.unidadMedida || 'libras';
    document.getElementById('editPrecioUnitario').value = venta.precioUnitario || 0;
    document.getElementById('editMetodoPago').value = venta.metodoPago || 'Efectivo';
    document.getElementById('editEstadoPago').value = venta.estadoPago || 'Pagado';
    document.getElementById('editDescuento').value = venta.descuentoAplicado || 0;
    document.getElementById('editNotas').value = venta.notas || '';
    
    calcularTotalesEdicion();
    
    document.getElementById('modalEditar').classList.add('active');
}

function calcularTotalesEdicion() {
    const cantidad = parseFloat(document.getElementById('editCantidad').value) || 0;
    const precioUnitario = parseFloat(document.getElementById('editPrecioUnitario').value) || 0;
    const descuento = parseFloat(document.getElementById('editDescuento').value) || 0;
    
    const subtotal = cantidad * precioUnitario;
    const total = subtotal - descuento;
    
    document.getElementById('editSubtotalDisplay').textContent = `Q${subtotal.toFixed(2)}`;
    document.getElementById('editDescuentoDisplay').textContent = `-Q${descuento.toFixed(2)}`;
    document.getElementById('editTotalDisplay').textContent = `Q${total.toFixed(2)}`;
}

async function guardarEdicion() {
    const ventaId = document.getElementById('editVentaId').value;
    
    const cantidad = parseFloat(document.getElementById('editCantidad').value) || 0;
    const precioUnitario = parseFloat(document.getElementById('editPrecioUnitario').value) || 0;
    const descuento = parseFloat(document.getElementById('editDescuento').value) || 0;
    
    const subtotal = cantidad * precioUnitario;
    const total = subtotal - descuento;
    
    const clienteId = document.getElementById('editClienteId').value;
    const cliente = clientesGlobal.find(c => c.id === clienteId);
    
    const datosActualizados = {
        clienteId: clienteId,
        clienteNombre: cliente?.nombre || ventaActual.clienteNombre,
        tipoHongo: document.getElementById('editTipoHongo').value,
        calidad: document.getElementById('editCalidad').value,
        cantidad: cantidad,
        unidadMedida: document.getElementById('editUnidadMedida').value,
        precioUnitario: precioUnitario,
        metodoPago: document.getElementById('editMetodoPago').value,
        estadoPago: document.getElementById('editEstadoPago').value,
        descuentoAplicado: descuento,
        subtotal: subtotal,
        total: total,
        notas: document.getElementById('editNotas').value,
        fechaModificacion: new Date()
    };
    
    try {
        const ventaRef = doc(db, 'ventas', ventaId);
        await updateDoc(ventaRef, datosActualizados);
        
        mostrarToast('¡Venta actualizada exitosamente!', 'success');
        cerrarModal('modalEditar');
        await cargarDatos();
    } catch (error) {
        console.error('Error al actualizar venta:', error);
        mostrarToast('Error al actualizar la venta: ' + error.message, 'error');
    }
}

window.eliminarVenta = async function(id, clienteNombre) {
    const nombreDecodificado = clienteNombre.replace(/&quot;/g, '"')
                                     .replace(/&#039;/g, "'")
                                     .replace(/&amp;/g, '&')
                                     .replace(/&lt;/g, '<')
                                     .replace(/&gt;/g, '>');
    
    const confirmar = confirm(`¿Estás seguro de eliminar la venta de "${nombreDecodificado}"?\n\nEsta acción no se puede deshacer.`);
    
    if (!confirmar) return;
    
    try {
        await deleteDoc(doc(db, 'ventas', id));
        mostrarToast('Venta eliminada correctamente', 'success');
        await cargarDatos();
    } catch (error) {
        console.error('Error al eliminar venta:', error);
        mostrarToast('Error al eliminar la venta: ' + error.message, 'error');
    }
};

function aplicarFiltros() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const fechaDesde = document.getElementById('fechaDesde').value;
    const fechaHasta = document.getElementById('fechaHasta').value;
    const estadoFiltro = document.getElementById('estadoFiltro').value;
    
    let ventasFiltradas = [...ventasGlobal];
    
    if (searchTerm) {
        ventasFiltradas = ventasFiltradas.filter(v =>
            v.clienteNombre?.toLowerCase().includes(searchTerm) ||
            v.tipoHongo?.toLowerCase().includes(searchTerm) ||
            v.metodoPago?.toLowerCase().includes(searchTerm)
        );
    }
    
    if (fechaDesde) {
        const desde = new Date(fechaDesde);
        ventasFiltradas = ventasFiltradas.filter(v => {
            const fechaVenta = v.fecha.toDate ? v.fecha.toDate() : new Date(v.fecha);
            return fechaVenta >= desde;
        });
    }
    
    if (fechaHasta) {
        const hasta = new Date(fechaHasta);
        hasta.setHours(23, 59, 59);
        ventasFiltradas = ventasFiltradas.filter(v => {
            const fechaVenta = v.fecha.toDate ? v.fecha.toDate() : new Date(v.fecha);
            return fechaVenta <= hasta;
        });
    }
    
    if (estadoFiltro) {
        ventasFiltradas = ventasFiltradas.filter(v => v.estadoPago === estadoFiltro);
    }
    
    cargarTablaVentas(ventasFiltradas);
    document.getElementById('totalVentas').textContent = ventasFiltradas.length;
}

function limpiarFiltros() {
    document.getElementById('searchInput').value = '';
    document.getElementById('fechaDesde').value = '';
    document.getElementById('fechaHasta').value = '';
    document.getElementById('estadoFiltro').value = '';
    
    cargarTablaVentas(ventasGlobal);
    document.getElementById('totalVentas').textContent = ventasGlobal.length;
}

function exportarVentas() {
    if (ventasGlobal.length === 0) {
        mostrarToast('No hay ventas para exportar', 'warning');
        return;
    }
    
    const headers = ['Fecha', 'Cliente', 'Hongo', 'Cantidad', 'Unidad', 'Precio Unit.', 'Calidad', 'Método Pago', 'Estado', 'Subtotal', 'Descuento', 'Total'];
    const rows = ventasGlobal.map(v => [
        formatearFecha(v.fecha),
        v.clienteNombre || '',
        v.tipoHongo || '',
        v.cantidad || 0,
        v.unidadMedida || '',
        v.precioUnitario || 0,
        v.calidad || '',
        v.metodoPago || '',
        v.estadoPago || '',
        v.subtotal || 0,
        v.descuentoAplicado || 0,
        v.total || 0
    ]);
    
    let csvContent = headers.join(',') + '\n';
    rows.forEach(row => {
        csvContent += row.join(',') + '\n';
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `ventas_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    mostrarToast('¡Ventas exportadas exitosamente!', 'success');
}

window.cerrarModal = function(modalId) {
    document.getElementById(modalId).classList.remove('active');
};

// ==================== GENERADOR DE RECIBO PDF ====================
function generarReciboPDF(venta) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const colorPrimario = [74, 124, 44];
    const colorSecundario = [45, 80, 22];
    const colorTexto = [31, 41, 55];
    const colorGris = [107, 114, 128];
    
    let y = 20;
    
    // ==================== ENCABEZADO ====================
    doc.setFillColor(...colorPrimario);
    doc.rect(0, 0, 210, 60, 'F');
    
    doc.setFontSize(40);
    doc.text(CONFIG_NEGOCIO.logo, 20, 35);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont(undefined, 'bold');
    doc.text(CONFIG_NEGOCIO.nombre, 45, 30);
    
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(CONFIG_NEGOCIO.slogan, 45, 38);
    
    doc.setFontSize(9);
    doc.text(CONFIG_NEGOCIO.direccion, 150, 25);
    doc.text(`Tel: ${CONFIG_NEGOCIO.telefono}`, 150, 32);
    doc.text(CONFIG_NEGOCIO.email, 150, 39);
    
    doc.setFillColor(255, 255, 255);
    doc.setTextColor(...colorPrimario);
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('RECIBO DE VENTA', 105, 52, { align: 'center' });
    
    y = 70;
    
    // ==================== INFORMACIÓN DEL RECIBO ====================
    doc.setTextColor(...colorTexto);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    
    const numeroRecibo = `REC-${venta.id.substring(0, 8).toUpperCase()}`;
    doc.text(`Recibo No: ${numeroRecibo}`, 20, y);
    
    const fecha = formatearFecha(venta.fecha);
    doc.text(`Fecha: ${fecha}`, 150, y);
    
    y += 15;
    
    // ==================== DATOS DEL CLIENTE ====================
    doc.setFillColor(240, 240, 240);
    doc.rect(15, y, 180, 25, 'F');
    
    y += 7;
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('DATOS DEL CLIENTE', 20, y);
    
    y += 7;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.text(`Cliente: ${venta.clienteNombre || 'Cliente General'}`, 20, y);
    
    if (venta.clienteTelefono) {
        doc.text(`Telefono: ${venta.clienteTelefono}`, 120, y);
    }
    
    y += 6;
    if (venta.clienteEmail) {
        doc.text(`Email: ${venta.clienteEmail}`, 20, y);
    }
    
    y += 15;
    
    // ==================== DETALLES DE LA VENTA ====================
    doc.setFont(undefined, 'bold');
    doc.setFontSize(11);
    doc.text('DETALLE DE LA VENTA', 20, y);
    
    y += 8;
    
    doc.setFillColor(...colorPrimario);
    doc.rect(15, y - 5, 180, 10, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text('PRODUCTO', 20, y);
    doc.text('CANTIDAD', 80, y);
    doc.text('PRECIO UNIT.', 115, y);
    doc.text('SUBTOTAL', 165, y);
    
    y += 8;
    
    doc.setTextColor(...colorTexto);
    doc.setFont(undefined, 'normal');
    
    const producto = `${venta.tipoHongo || 'Hongo'} (${venta.calidad || 'Estandar'})`;
    const cantidad = `${venta.cantidad || 0} ${venta.unidadMedida || ''}`;
    const precioUnit = `Q${parseFloat(venta.precioUnitario || 0).toFixed(2)}`;
    const subtotal = `Q${parseFloat(venta.subtotal || 0).toFixed(2)}`;
    
    doc.text(producto, 20, y);
    doc.text(cantidad, 80, y);
    doc.text(precioUnit, 115, y);
    doc.text(subtotal, 165, y);
    
    y += 10;
    
    doc.setDrawColor(...colorGris);
    doc.line(15, y, 195, y);
    
    y += 10;
    
    // ==================== TOTALES ====================
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    
    doc.text('Subtotal:', 130, y);
    doc.text(`Q${parseFloat(venta.subtotal || 0).toFixed(2)}`, 165, y);
    
    y += 7;
    
    if (venta.descuentoAplicado && parseFloat(venta.descuentoAplicado) > 0) {
        doc.setTextColor(...colorPrimario);
        doc.text('Descuento:', 130, y);
        doc.text(`-Q${parseFloat(venta.descuentoAplicado).toFixed(2)}`, 165, y);
        y += 7;
    }
    
    doc.setDrawColor(...colorPrimario);
    doc.setLineWidth(0.5);
    doc.line(125, y, 195, y);
    
    y += 8;
    
    doc.setFont(undefined, 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...colorPrimario);
    doc.text('TOTAL:', 130, y);
    doc.text(`Q${parseFloat(venta.total || 0).toFixed(2)}`, 165, y);
    
    y += 15;
    
    // ==================== INFORMACIÓN DE PAGO ====================
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(...colorTexto);
    doc.text('INFORMACION DE PAGO', 20, y);
    
    y += 7;
    doc.setFont(undefined, 'normal');
    doc.text(`Metodo de Pago: ${venta.metodoPago || 'N/A'}`, 20, y);
    
    const estadoBadge = venta.estadoPago === 'Pagado' ? 'PAGADO' : 
                       venta.estadoPago === 'Pendiente' ? 'PENDIENTE' : 'PARCIAL';
    doc.text(`Estado: ${estadoBadge}`, 120, y);
    
    if (venta.notas) {
        y += 15;
        doc.setFont(undefined, 'bold');
        doc.text('NOTAS:', 20, y);
        y += 6;
        doc.setFont(undefined, 'normal');
        doc.setFontSize(9);
        const lineasNotas = doc.splitTextToSize(venta.notas, 170);
        doc.text(lineasNotas, 20, y);
    }
    
    // ==================== FOOTER ====================
    const footerY = 270;
    
    doc.setDrawColor(...colorPrimario);
    doc.setLineWidth(1);
    doc.line(15, footerY, 195, footerY);
    
    doc.setFontSize(8);
    doc.setTextColor(...colorGris);
    doc.setFont(undefined, 'italic');
    doc.text('Gracias por su compra', 105, footerY + 5, { align: 'center' });
    doc.text('Este es un recibo generado automaticamente', 105, footerY + 10, { align: 'center' });
    
    // ==================== GUARDAR PDF ====================
    const nombreArchivo = `Recibo_${numeroRecibo}_${venta.clienteNombre.replace(/\s+/g, '_')}.pdf`;
    doc.save(nombreArchivo);
    
    mostrarToast('✅ Recibo generado exitosamente', 'success');
}
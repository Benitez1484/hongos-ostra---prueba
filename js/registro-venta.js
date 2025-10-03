// js/registro-venta.js - VERSIÓN SIN TOASTS MOLESTOS
import { db, collection, addDoc } from './firebase-config.js';
import { cargarClientes, mostrarError, verificarConexion, reintentarConexion } from './common.js';

let clientesGlobal = [];
let datosVentaTemporal = null;

// Hacer función global
window.reintentarConexionManual = async function() {
    await reintentarConexion();
    window.location.reload();
};

document.addEventListener('DOMContentLoaded', async () => {
    const conectado = await verificarConexion();
    
    if (conectado) {
        await inicializarPagina();
        configurarEventos();
    } else {
        mostrarToast('Error de conexión a Firebase. Verifica tu configuración.', 'error');
    }
});

async function inicializarPagina() {
    clientesGlobal = await cargarClientes();
    cargarSelectClientes();
    calcularTotales();
}

function cargarSelectClientes() {
    const select = document.getElementById('clienteId');
    select.innerHTML = '<option value="">Seleccionar cliente</option>';
    
    clientesGlobal.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.textContent = cliente.nombre;
        select.appendChild(option);
    });
}

function configurarEventos() {
    // Mostrar info del cliente seleccionado
    document.getElementById('clienteId').addEventListener('change', mostrarInfoCliente);
    
    // Mostrar campo "Otro" tipo de hongo
    document.getElementById('tipoHongo').addEventListener('change', toggleOtroHongo);
    
    // Calcular totales
    document.getElementById('cantidad').addEventListener('input', calcularTotales);
    document.getElementById('precioUnitario').addEventListener('input', calcularTotales);
    document.getElementById('descuento').addEventListener('input', calcularTotales);
    document.getElementById('tipoDescuento').addEventListener('change', calcularTotales);
    
    // Estado de pago
    document.getElementById('estadoPago').addEventListener('change', toggleMontoPagado);
    document.getElementById('montoPagado').addEventListener('input', calcularSaldoPendiente);
    
    // Vista previa
    document.getElementById('btnVistaPrevia').addEventListener('click', mostrarVistaPrevia);
    document.getElementById('btnCerrarPrevia').addEventListener('click', cerrarVistaPrevia);
    document.getElementById('btnCancelarPrevia').addEventListener('click', cerrarVistaPrevia);
    
    // Confirmar y registrar
    document.getElementById('btnConfirmarVenta').addEventListener('click', confirmarYGuardarVenta);
    document.getElementById('btnRegistrarVenta').addEventListener('click', registrarVentaDirecta);
    
    // Modal cliente
    document.getElementById('btnNuevoCliente').addEventListener('click', abrirModalCliente);
    document.getElementById('btnCerrarModalCliente').addEventListener('click', cerrarModalCliente);
    document.getElementById('btnCancelarCliente').addEventListener('click', cerrarModalCliente);
    document.getElementById('btnGuardarCliente').addEventListener('click', guardarCliente);
}

function mostrarInfoCliente() {
    const clienteId = document.getElementById('clienteId').value;
    const infoBox = document.getElementById('infoCliente');
    
    if (!clienteId) {
        infoBox.style.display = 'none';
        return;
    }
    
    const cliente = clientesGlobal.find(c => c.id === clienteId);
    if (cliente) {
        document.getElementById('infoTelefono').textContent = cliente.telefono || 'No registrado';
        document.getElementById('infoEmail').textContent = cliente.email || 'No registrado';
        document.getElementById('infoDireccion').textContent = cliente.direccion || 'No registrada';
        infoBox.style.display = 'block';
    }
}

function toggleOtroHongo() {
    const tipo = document.getElementById('tipoHongo').value;
    const otroGroup = document.getElementById('otroHongoGroup');
    otroGroup.style.display = tipo === 'Otro' ? 'block' : 'none';
}

function toggleMontoPagado() {
    const estado = document.getElementById('estadoPago').value;
    const montoGroup = document.getElementById('montoPagadoGroup');
    montoGroup.style.display = estado === 'Parcial' ? 'grid' : 'none';
    
    if (estado === 'Parcial') {
        calcularSaldoPendiente();
    }
}

function calcularTotales() {
    const cantidad = parseFloat(document.getElementById('cantidad').value) || 0;
    const precioUnitario = parseFloat(document.getElementById('precioUnitario').value) || 0;
    const descuento = parseFloat(document.getElementById('descuento').value) || 0;
    const tipoDescuento = document.getElementById('tipoDescuento').value;
    
    const subtotal = cantidad * precioUnitario;
    let descuentoAplicado = descuento;
    
    if (tipoDescuento === 'Porcentaje') {
        descuentoAplicado = (subtotal * descuento) / 100;
    }
    
    const total = subtotal - descuentoAplicado;
    
    document.getElementById('subtotalDisplay').textContent = `Q${subtotal.toFixed(2)}`;
    document.getElementById('descuentoDisplay').textContent = `-Q${descuentoAplicado.toFixed(2)}`;
    document.getElementById('totalPagar').textContent = `Q${total.toFixed(2)}`;
    
    // Si hay pago parcial, actualizar saldo pendiente
    if (document.getElementById('estadoPago').value === 'Parcial') {
        calcularSaldoPendiente();
    }
}

function calcularSaldoPendiente() {
    const totalText = document.getElementById('totalPagar').textContent;
    const total = parseFloat(totalText.replace('Q', ''));
    const montoPagado = parseFloat(document.getElementById('montoPagado').value) || 0;
    const saldo = total - montoPagado;
    
    document.getElementById('saldoPendiente').value = saldo.toFixed(2);
}

function obtenerDatosFormulario() {
    const clienteId = document.getElementById('clienteId').value;
    const cliente = clientesGlobal.find(c => c.id === clienteId);
    
    let tipoHongo = document.getElementById('tipoHongo').value;
    if (tipoHongo === 'Otro') {
        tipoHongo = document.getElementById('otroHongo').value || 'Otro';
    }
    
    const cantidad = parseFloat(document.getElementById('cantidad').value) || 0;
    const precioUnitario = parseFloat(document.getElementById('precioUnitario').value) || 0;
    const descuento = parseFloat(document.getElementById('descuento').value) || 0;
    const tipoDescuento = document.getElementById('tipoDescuento').value;
    
    const subtotal = cantidad * precioUnitario;
    let descuentoAplicado = descuento;
    
    if (tipoDescuento === 'Porcentaje') {
        descuentoAplicado = (subtotal * descuento) / 100;
    }
    
    const total = subtotal - descuentoAplicado;
    
    const estadoPago = document.getElementById('estadoPago').value;
    let montoPagado = total;
    let saldoPendiente = 0;
    
    if (estadoPago === 'Parcial') {
        montoPagado = parseFloat(document.getElementById('montoPagado').value) || 0;
        saldoPendiente = total - montoPagado;
    } else if (estadoPago === 'Pendiente') {
        montoPagado = 0;
        saldoPendiente = total;
    }
    
    return {
        // Cliente
        clienteId: clienteId,
        clienteNombre: cliente?.nombre || '',
        clienteTelefono: cliente?.telefono || '',
        clienteEmail: cliente?.email || '',
        
        // Producto
        tipoHongo: tipoHongo,
        cantidad: cantidad,
        unidadMedida: document.getElementById('unidadMedida').value,
        precioUnitario: precioUnitario,
        calidad: document.getElementById('calidad').value,
        
        // Pago
        metodoPago: document.getElementById('metodoPago').value,
        estadoPago: estadoPago,
        montoPagado: montoPagado,
        saldoPendiente: saldoPendiente,
        descuento: descuento,
        tipoDescuento: tipoDescuento,
        descuentoAplicado: descuentoAplicado,
        numeroFactura: document.getElementById('numeroFactura').value,
        
        // Totales
        subtotal: subtotal,
        total: total,
        
        // Otros
        notas: document.getElementById('notas').value,
        fecha: new Date()
    };
}

function validarFormulario(datos) {
    if (!datos.clienteId) {
        mostrarError('Por favor selecciona un cliente');
        document.getElementById('clienteId').focus();
        return false;
    }
    
    if (!datos.cantidad || datos.cantidad <= 0) {
        mostrarError('Por favor ingresa una cantidad válida');
        document.getElementById('cantidad').focus();
        return false;
    }
    
    if (!datos.precioUnitario || datos.precioUnitario <= 0) {
        mostrarError('Por favor ingresa un precio válido');
        document.getElementById('precioUnitario').focus();
        return false;
    }
    
    if (datos.estadoPago === 'Parcial' && datos.montoPagado <= 0) {
        mostrarError('Por favor ingresa el monto pagado');
        document.getElementById('montoPagado').focus();
        return false;
    }
    
    return true;
}

function mostrarVistaPrevia() {
    const datos = obtenerDatosFormulario();
    
    if (!validarFormulario(datos)) {
        return;
    }
    
    datosVentaTemporal = datos;
    
    const previaHTML = `
        <div class="preview-section">
            <h3>📋 Información del Cliente</h3>
            <div class="preview-grid">
                <div class="preview-item">
                    <span class="preview-label">Cliente</span>
                    <span class="preview-value">${datos.clienteNombre}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Teléfono</span>
                    <span class="preview-value">${datos.clienteTelefono || 'No registrado'}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Email</span>
                    <span class="preview-value">${datos.clienteEmail || 'No registrado'}</span>
                </div>
            </div>
        </div>

        <div class="preview-section">
            <h3>🍄 Detalles del Producto</h3>
            <div class="preview-grid">
                <div class="preview-item">
                    <span class="preview-label">Tipo de Hongo</span>
                    <span class="preview-value">${datos.tipoHongo}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Cantidad</span>
                    <span class="preview-value">${datos.cantidad} ${datos.unidadMedida}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Precio Unitario</span>
                    <span class="preview-value">Q${datos.precioUnitario.toFixed(2)}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Calidad</span>
                    <span class="preview-value">${datos.calidad}</span>
                </div>
            </div>
        </div>

        <div class="preview-section">
            <h3>💰 Información de Pago</h3>
            <div class="preview-grid">
                <div class="preview-item">
                    <span class="preview-label">Método de Pago</span>
                    <span class="preview-value">${datos.metodoPago}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Estado de Pago</span>
                    <span class="preview-value">
                        <span class="preview-badge ${
                            datos.estadoPago === 'Pagado' ? 'badge-success' : 
                            datos.estadoPago === 'Pendiente' ? 'badge-warning' : 'badge-info'
                        }">
                            ${datos.estadoPago}
                        </span>
                    </span>
                </div>
                ${datos.numeroFactura ? `
                <div class="preview-item">
                    <span class="preview-label">Número de Factura</span>
                    <span class="preview-value">${datos.numeroFactura}</span>
                </div>` : ''}
                ${datos.estadoPago === 'Parcial' ? `
                <div class="preview-item">
                    <span class="preview-label">Monto Pagado</span>
                    <span class="preview-value">Q${datos.montoPagado.toFixed(2)}</span>
                </div>
                <div class="preview-item">
                    <span class="preview-label">Saldo Pendiente</span>
                    <span class="preview-value">Q${datos.saldoPendiente.toFixed(2)}</span>
                </div>` : ''}
            </div>
        </div>

        ${datos.notas ? `
        <div class="preview-section">
            <h3>📝 Notas</h3>
            <div class="preview-item">
                <span class="preview-value">${datos.notas}</span>
            </div>
        </div>` : ''}

        <div class="preview-total-box">
            <h3>Resumen de Totales</h3>
            <div style="display: flex; justify-content: space-between; margin: 1rem 0; opacity: 0.9;">
                <span>Subtotal:</span>
                <span>Q${datos.subtotal.toFixed(2)}</span>
            </div>
            ${datos.descuentoAplicado > 0 ? `
            <div style="display: flex; justify-content: space-between; margin: 1rem 0; opacity: 0.9;">
                <span>Descuento (${datos.tipoDescuento === 'Porcentaje' ? datos.descuento + '%' : 'Fijo'}):</span>
                <span>-Q${datos.descuentoAplicado.toFixed(2)}</span>
            </div>` : ''}
            <hr style="border: none; border-top: 2px solid rgba(255,255,255,0.3); margin: 1rem 0;">
            <div class="preview-total-amount">
                Q${datos.total.toFixed(2)}
            </div>
        </div>
    `;
    
    document.getElementById('previaContent').innerHTML = previaHTML;
    document.getElementById('modalVistaPrevia').classList.add('active');
}

function cerrarVistaPrevia() {
    document.getElementById('modalVistaPrevia').classList.remove('active');
    datosVentaTemporal = null;
}

async function confirmarYGuardarVenta() {
    if (!datosVentaTemporal) {
        mostrarError('Error al obtener los datos de la venta');
        return;
    }
    
    // Mostrar estado de carga en el botón
    const btnConfirmar = document.getElementById('btnConfirmarVenta');
    const textoOriginal = btnConfirmar.innerHTML;
    btnConfirmar.disabled = true;
    btnConfirmar.classList.add('btn-loading');
    btnConfirmar.innerHTML = 'Guardando...';
    
    try {
        await addDoc(collection(db, "ventas"), datosVentaTemporal);
        
        // Actualizar indicador de conexión
        const statusIcon = document.getElementById('connectionIcon');
        const statusText = document.getElementById('connectionStatus');
        if (statusIcon) statusIcon.textContent = '✅';
        if (statusText) statusText.textContent = 'Venta guardada';
        
        cerrarVistaPrevia();
        limpiarFormulario();
        
        // Restaurar indicador después de 2 segundos
        setTimeout(() => {
            if (statusIcon) statusIcon.textContent = '✅';
            if (statusText) statusText.textContent = 'Conectado';
        }, 2000);
        
    } catch (error) {
        console.error('Error al registrar venta:', error);
        mostrarError('Error al registrar la venta: ' + error.message);
        
        // Restaurar botón
        btnConfirmar.disabled = false;
        btnConfirmar.classList.remove('btn-loading');
        btnConfirmar.innerHTML = textoOriginal;
    }
}

async function registrarVentaDirecta() {
    const datos = obtenerDatosFormulario();
    
    if (!validarFormulario(datos)) {
        return;
    }
    
    // Mostrar estado de carga en el botón
    const btnRegistrar = document.getElementById('btnRegistrarVenta');
    const textoOriginal = btnRegistrar.innerHTML;
    btnRegistrar.disabled = true;
    btnRegistrar.classList.add('btn-loading');
    btnRegistrar.innerHTML = 'Guardando...';
    
    try {
        await addDoc(collection(db, "ventas"), datos);
        
        // Actualizar indicador de conexión
        const statusIcon = document.getElementById('connectionIcon');
        const statusText = document.getElementById('connectionStatus');
        if (statusIcon) statusIcon.textContent = '✅';
        if (statusText) statusText.textContent = 'Venta guardada';
        
        limpiarFormulario();
        
        // Restaurar botón
        btnRegistrar.disabled = false;
        btnRegistrar.classList.remove('btn-loading');
        btnRegistrar.innerHTML = textoOriginal;
        
        // Restaurar indicador después de 2 segundos
        setTimeout(() => {
            if (statusIcon) statusIcon.textContent = '✅';
            if (statusText) statusText.textContent = 'Conectado';
        }, 2000);
        
    } catch (error) {
        console.error('Error al registrar venta:', error);
        mostrarError('Error al registrar la venta: ' + error.message);
        
        // Restaurar botón
        btnRegistrar.disabled = false;
        btnRegistrar.classList.remove('btn-loading');
        btnRegistrar.innerHTML = textoOriginal;
    }
}

function limpiarFormulario() {
    document.getElementById('clienteId').value = '';
    document.getElementById('tipoHongo').value = 'Ostra Blanco';
    document.getElementById('otroHongo').value = '';
    document.getElementById('cantidad').value = '';
    document.getElementById('unidadMedida').value = 'libras';
    document.getElementById('precioUnitario').value = '15';
    document.getElementById('calidad').value = 'Estándar';
    document.getElementById('metodoPago').value = 'Efectivo';
    document.getElementById('estadoPago').value = 'Pagado';
    document.getElementById('montoPagado').value = '';
    document.getElementById('descuento').value = '0';
    document.getElementById('tipoDescuento').value = 'Monto';
    document.getElementById('numeroFactura').value = '';
    document.getElementById('notas').value = '';
    
    document.getElementById('infoCliente').style.display = 'none';
    document.getElementById('otroHongoGroup').style.display = 'none';
    document.getElementById('montoPagadoGroup').style.display = 'none';
    
    calcularTotales();
}

function abrirModalCliente() {
    limpiarFormularioCliente();
    document.getElementById('modalCliente').classList.add('active');
}

function cerrarModalCliente() {
    document.getElementById('modalCliente').classList.remove('active');
    limpiarFormularioCliente();
}

function limpiarFormularioCliente() {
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
        mostrarError('El nombre del cliente es requerido');
        document.getElementById('clienteNombre').focus();
        return;
    }
    
    if (!telefono) {
        mostrarError('El teléfono del cliente es requerido');
        document.getElementById('clienteTelefono').focus();
        return;
    }
    
    try {
        const docRef = await addDoc(collection(db, "clientes"), {
            nombre: nombre,
            telefono: telefono,
            email: email,
            direccion: direccion,
            fechaRegistro: new Date()
        });
        
        // Actualizar indicador
        const statusIcon = document.getElementById('connectionIcon');
        const statusText = document.getElementById('connectionStatus');
        if (statusIcon) statusIcon.textContent = '✅';
        if (statusText) statusText.textContent = 'Cliente guardado';
        
        cerrarModalCliente();
        
        // Recargar clientes y seleccionar el nuevo
        clientesGlobal = await cargarClientes();
        cargarSelectClientes();
        document.getElementById('clienteId').value = docRef.id;
        mostrarInfoCliente();
        
        // Restaurar indicador después de 2 segundos
        setTimeout(() => {
            if (statusIcon) statusIcon.textContent = '✅';
            if (statusText) statusText.textContent = 'Conectado';
        }, 2000);
        
    } catch (error) {
        console.error('Error al guardar cliente:', error);
        mostrarError('Error al guardar el cliente: ' + error.message);
    }
}
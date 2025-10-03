// js/informes.js - VERSIÓN CORREGIDA
import { cargarVentas, cargarClientes, formatearFecha, verificarConexion, reintentarConexion, mostrarToast } from './common.js';

let ventasGlobal = [];
let ventasFiltradas = [];

// Hacer función global
window.reintentarConexionManual = async function() {
    await reintentarConexion();
    window.location.reload();
};

document.addEventListener('DOMContentLoaded', async () => {
    const conectado = await verificarConexion();
    
    if (conectado) {
        await cargarInformes();
        configurarEventos();
    } else {
        mostrarToast('Error de conexión. Verifica tu configuración de Firebase.', 'error');
    }
});

function configurarEventos() {
    document.getElementById('btnExportar').addEventListener('click', exportarDatos);
    document.getElementById('searchVentas').addEventListener('input', filtrarVentas);
}

async function cargarInformes() {
    try {
        ventasGlobal = await cargarVentas();
        ventasFiltradas = [...ventasGlobal];
        const clientes = await cargarClientes();
        
        // Calcular estadísticas
        calcularResumenGeneral(ventasGlobal, clientes);
        calcularMetricasPago(ventasGlobal);
        calcularMetricasProducto(ventasGlobal);
        
        // Cargar tablas
        cargarVentasPorHongo(ventasGlobal);
        cargarVentasPorMetodo(ventasGlobal);
        cargarVentasPorCalidad(ventasGlobal);
        cargarHistorialVentas(ventasGlobal);
    } catch (error) {
        console.error('Error al cargar informes:', error);
        mostrarToast('Error al cargar informes: ' + error.message, 'error');
    }
}

function calcularResumenGeneral(ventas, clientes) {
    const totalIngresos = ventas.reduce((sum, v) => sum + parseFloat(v.total || 0), 0);
    const cantidadTotal = ventas.reduce((sum, v) => sum + parseFloat(v.cantidad || 0), 0);
    
    document.getElementById('totalIngresos').textContent = `Q${totalIngresos.toFixed(2)}`;
    document.getElementById('totalVentas').textContent = ventas.length;
    document.getElementById('cantidadTotal').textContent = cantidadTotal.toFixed(2);
    document.getElementById('totalClientes').textContent = clientes.length;
}

function calcularMetricasPago(ventas) {
    let pagosPagados = 0;
    let pagosPendientes = 0;
    let pagosParciales = 0;
    
    ventas.forEach(v => {
        const total = parseFloat(v.total || 0);
        if (v.estadoPago === 'Pagado') {
            pagosPagados += total;
        } else if (v.estadoPago === 'Pendiente') {
            pagosPendientes += total;
        } else if (v.estadoPago === 'Parcial') {
            pagosParciales += total;
        }
    });
    
    const ticketPromedio = ventas.length > 0 ? ventas.reduce((sum, v) => sum + parseFloat(v.total || 0), 0) / ventas.length : 0;
    
    document.getElementById('pagosPagados').textContent = `Q${pagosPagados.toFixed(2)}`;
    document.getElementById('pagosPendientes').textContent = `Q${pagosPendientes.toFixed(2)}`;
    document.getElementById('pagosParciales').textContent = `Q${pagosParciales.toFixed(2)}`;
    document.getElementById('ticketPromedio').textContent = `Q${ticketPromedio.toFixed(2)}`;
}

function calcularMetricasProducto(ventas) {
    if (ventas.length === 0) {
        document.getElementById('productoTop').textContent = 'Sin datos';
        document.getElementById('calidadTop').textContent = 'Sin datos';
        document.getElementById('unidadTop').textContent = 'Sin datos';
        document.getElementById('precioPromedio').textContent = 'Q0.00';
        return;
    }
    
    // Producto más vendido
    const productosCont = {};
    ventas.forEach(v => {
        const tipo = v.tipoHongo || 'Sin especificar';
        productosCont[tipo] = (productosCont[tipo] || 0) + 1;
    });
    const productoTop = Object.entries(productosCont).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('productoTop').textContent = productoTop ? productoTop[0] : 'Sin datos';
    
    // Calidad más vendida
    const calidadCont = {};
    ventas.forEach(v => {
        const calidad = v.calidad || 'Estándar';
        calidadCont[calidad] = (calidadCont[calidad] || 0) + 1;
    });
    const calidadTop = Object.entries(calidadCont).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('calidadTop').textContent = calidadTop ? calidadTop[0] : 'Sin datos';
    
    // Unidad más usada
    const unidadCont = {};
    ventas.forEach(v => {
        const unidad = v.unidadMedida || 'libras';
        unidadCont[unidad] = (unidadCont[unidad] || 0) + 1;
    });
    const unidadTop = Object.entries(unidadCont).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('unidadTop').textContent = unidadTop ? unidadTop[0] : 'Sin datos';
    
    // Precio promedio
    const precioPromedio = ventas.reduce((sum, v) => sum + parseFloat(v.precioUnitario || 0), 0) / ventas.length;
    document.getElementById('precioPromedio').textContent = `Q${precioPromedio.toFixed(2)}`;
}

function cargarVentasPorHongo(ventas) {
    const tbody = document.getElementById('ventasPorHongoTable');
    
    if (ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center">No hay datos para mostrar</td></tr>';
        return;
    }
    
    // Agrupar por tipo de hongo
    const ventasPorHongo = {};
    ventas.forEach(v => {
        const tipo = v.tipoHongo || 'Sin especificar';
        if (!ventasPorHongo[tipo]) {
            ventasPorHongo[tipo] = {
                cantidad: 0,
                unidades: v.unidadMedida || 'unidades',
                numVentas: 0,
                total: 0
            };
        }
        ventasPorHongo[tipo].cantidad += parseFloat(v.cantidad || 0);
        ventasPorHongo[tipo].numVentas += 1;
        ventasPorHongo[tipo].total += parseFloat(v.total || 0);
    });
    
    tbody.innerHTML = Object.entries(ventasPorHongo)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([tipo, data]) => `
        <tr>
            <td style="font-weight: 600;">🍄 ${tipo}</td>
            <td>${data.cantidad.toFixed(2)}</td>
            <td>${data.unidades}</td>
            <td>${data.numVentas}</td>
            <td style="font-weight: 700; color: var(--color-success);">Q${data.total.toFixed(2)}</td>
            <td>Q${(data.total / data.numVentas).toFixed(2)}</td>
        </tr>
    `).join('');
}

function cargarVentasPorMetodo(ventas) {
    const tbody = document.getElementById('ventasPorMetodoTable');
    
    if (ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">No hay datos para mostrar</td></tr>';
        return;
    }
    
    // Agrupar por método de pago
    const ventasPorMetodo = {};
    const totalGeneral = ventas.reduce((sum, v) => sum + parseFloat(v.total || 0), 0);
    
    ventas.forEach(v => {
        const metodo = v.metodoPago || 'No especificado';
        if (!ventasPorMetodo[metodo]) {
            ventasPorMetodo[metodo] = { cantidad: 0, total: 0 };
        }
        ventasPorMetodo[metodo].cantidad += 1;
        ventasPorMetodo[metodo].total += parseFloat(v.total || 0);
    });
    
    const iconos = {
        'Efectivo': '💵',
        'Transferencia': '🏦',
        'Tarjeta': '💳',
        'Cheque': '📝',
        'Otro': '🔄'
    };
    
    tbody.innerHTML = Object.entries(ventasPorMetodo)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([metodo, data]) => {
            const porcentaje = ((data.total / totalGeneral) * 100).toFixed(1);
            return `
            <tr>
                <td style="font-weight: 600;">${iconos[metodo] || '💰'} ${metodo}</td>
                <td>${data.cantidad}</td>
                <td style="font-weight: 700; color: var(--color-success);">Q${data.total.toFixed(2)}</td>
                <td>
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-weight: 600;">${porcentaje}%</span>
                        <div style="flex: 1; max-width: 100px; height: 8px; background: #e5e7eb; border-radius: 4px; overflow: hidden;">
                            <div style="width: ${porcentaje}%; height: 100%; background: var(--color-success);"></div>
                        </div>
                    </div>
                </td>
            </tr>
        `}).join('');
}

function cargarVentasPorCalidad(ventas) {
    const tbody = document.getElementById('ventasPorCalidadTable');
    
    if (ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">No hay datos para mostrar</td></tr>';
        return;
    }
    
    // Agrupar por calidad
    const ventasPorCalidad = {};
    ventas.forEach(v => {
        const calidad = v.calidad || 'Estándar';
        if (!ventasPorCalidad[calidad]) {
            ventasPorCalidad[calidad] = { cantidad: 0, numVentas: 0, total: 0 };
        }
        ventasPorCalidad[calidad].cantidad += parseFloat(v.cantidad || 0);
        ventasPorCalidad[calidad].numVentas += 1;
        ventasPorCalidad[calidad].total += parseFloat(v.total || 0);
    });
    
    const iconosCalidad = {
        'Premium': '⭐⭐⭐',
        'Estándar': '⭐⭐',
        'Segunda': '⭐'
    };
    
    tbody.innerHTML = Object.entries(ventasPorCalidad)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([calidad, data]) => `
        <tr>
            <td style="font-weight: 600;">${iconosCalidad[calidad] || '⭐'} ${calidad}</td>
            <td>${data.cantidad.toFixed(2)}</td>
            <td>${data.numVentas}</td>
            <td style="font-weight: 700; color: var(--color-success);">Q${data.total.toFixed(2)}</td>
        </tr>
    `).join('');
}

function cargarHistorialVentas(ventas) {
    const tbody = document.getElementById('historialVentasTable');
    
    if (ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" class="text-center">No hay ventas registradas</td></tr>';
        return;
    }
    
    tbody.innerHTML = ventas.map(venta => {
        const estadoBadge = getEstadoBadge(venta.estadoPago);
        return `
        <tr>
            <td style="white-space: nowrap; font-size: 0.9rem;">${formatearFecha(venta.fecha)}</td>
            <td style="font-weight: 500;">${venta.clienteNombre || 'N/A'}</td>
            <td>${venta.tipoHongo || 'N/A'}</td>
            <td>${parseFloat(venta.cantidad || 0).toFixed(2)} ${venta.unidadMedida || ''}</td>
            <td>${venta.calidad || 'Estándar'}</td>
            <td>${venta.metodoPago || 'N/A'}</td>
            <td>${estadoBadge}</td>
            <td>Q${parseFloat(venta.subtotal || 0).toFixed(2)}</td>
            <td style="color: var(--color-danger);">-Q${parseFloat(venta.descuentoAplicado || 0).toFixed(2)}</td>
            <td style="font-weight: 700; color: var(--color-success);">Q${parseFloat(venta.total || 0).toFixed(2)}</td>
        </tr>
    `}).join('');
}

function getEstadoBadge(estado) {
    const badges = {
        'Pagado': '<span class="badge badge-success">✅ Pagado</span>',
        'Pendiente': '<span class="badge badge-warning">⏳ Pendiente</span>',
        'Parcial': '<span class="badge badge-info">📊 Parcial</span>'
    };
    return badges[estado] || '<span class="badge">Sin estado</span>';
}

function filtrarVentas(e) {
    const searchTerm = e.target.value.toLowerCase();
    
    if (!searchTerm) {
        ventasFiltradas = [...ventasGlobal];
    } else {
        ventasFiltradas = ventasGlobal.filter(v => {
            return (
                v.clienteNombre?.toLowerCase().includes(searchTerm) ||
                v.tipoHongo?.toLowerCase().includes(searchTerm) ||
                v.metodoPago?.toLowerCase().includes(searchTerm) ||
                v.estadoPago?.toLowerCase().includes(searchTerm)
            );
        });
    }
    
    cargarHistorialVentas(ventasFiltradas);
}

function exportarDatos() {
    if (ventasGlobal.length === 0) {
        mostrarToast('No hay datos para exportar', 'warning');
        return;
    }
    
    // Crear CSV
    const headers = ['Fecha', 'Cliente', 'Hongo', 'Cantidad', 'Unidad', 'Calidad', 'Método Pago', 'Estado', 'Subtotal', 'Descuento', 'Total'];
    const rows = ventasGlobal.map(v => [
        formatearFecha(v.fecha),
        v.clienteNombre || '',
        v.tipoHongo || '',
        v.cantidad || 0,
        v.unidadMedida || '',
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
    
    // Descargar archivo
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `ventas_hongos_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    mostrarToast('¡Datos exportados exitosamente!', 'success');
}
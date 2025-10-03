// js/index.js - VERSIÓN COMPLETAMENTE FUNCIONAL
import { cargarVentas, verificarConexion, reintentarConexion, mostrarToast } from './common.js';

// Hacer función global para reintentar conexión
window.reintentarConexionManual = async function() {
    await reintentarConexion();
    await cargarDashboard();
};

// Cargar datos al iniciar
document.addEventListener('DOMContentLoaded', async () => {
    // Verificar conexión primero
    const conectado = await verificarConexion();
    
    if (conectado) {
        await cargarDashboard();
    } else {
        // Mostrar mensaje de error
        document.getElementById('recentSalesTable').innerHTML = 
            '<tr><td colspan="4" class="text-center" style="color: var(--color-danger); padding: 2rem;">Error de conexión. Verifica tu configuración de Firebase.</td></tr>';
        
        // Mostrar ceros en las estadísticas
        document.getElementById('totalVentas').textContent = 'Q0.00';
        document.getElementById('numeroVentas').textContent = '0';
        document.getElementById('cantidadTotal').textContent = '0';
        document.getElementById('promedioVenta').textContent = 'Q0.00';
    }
});

async function cargarDashboard() {
    try {
        // Mostrar spinner mientras carga
        document.getElementById('recentSalesTable').innerHTML = 
            '<tr><td colspan="4" class="text-center"><div class="spinner"></div></td></tr>';
        
        // Cargar ventas
        const ventas = await cargarVentas();
        
        // Calcular estadísticas
        const stats = calcularEstadisticasDashboard(ventas);
        
        // Actualizar estadísticas en el DOM
        document.getElementById('totalVentas').textContent = `Q${stats.totalVentas}`;
        document.getElementById('numeroVentas').textContent = stats.numeroVentas;
        document.getElementById('cantidadTotal').textContent = stats.cantidadTotal;
        document.getElementById('promedioVenta').textContent = `Q${stats.promedioVenta}`;
        
        // Cargar últimas ventas (máximo 5)
        cargarUltimasVentas(ventas.slice(0, 5));
        
    } catch (error) {
        console.error('Error al cargar dashboard:', error);
        mostrarToast('Error al cargar el dashboard: ' + error.message, 'error');
        
        document.getElementById('recentSalesTable').innerHTML = 
            '<tr><td colspan="4" class="text-center" style="color: var(--color-danger);">Error al cargar datos</td></tr>';
    }
}

function calcularEstadisticasDashboard(ventas) {
    if (!ventas || ventas.length === 0) {
        return {
            totalVentas: '0.00',
            numeroVentas: 0,
            cantidadTotal: '0.00',
            promedioVenta: '0.00'
        };
    }
    
    // Calcular total de ventas (suma de todos los totales)
    const totalVentas = ventas.reduce((sum, v) => {
        return sum + parseFloat(v.total || 0);
    }, 0);
    
    // Número de ventas
    const numeroVentas = ventas.length;
    
    // Cantidad total vendida (suma de todas las cantidades)
    const cantidadTotal = ventas.reduce((sum, v) => {
        return sum + parseFloat(v.cantidad || 0);
    }, 0);
    
    // Promedio por venta
    const promedioVenta = numeroVentas > 0 ? totalVentas / numeroVentas : 0;
    
    return {
        totalVentas: totalVentas.toFixed(2),
        numeroVentas: numeroVentas,
        cantidadTotal: cantidadTotal.toFixed(2),
        promedioVenta: promedioVenta.toFixed(2)
    };
}

function cargarUltimasVentas(ventas) {
    const tbody = document.getElementById('recentSalesTable');
    
    if (!ventas || ventas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">No hay ventas registradas</td></tr>';
        return;
    }
    
    tbody.innerHTML = ventas.map(venta => {
        const cliente = venta.clienteNombre || 'Cliente sin nombre';
        const hongo = venta.tipoHongo || 'Hongo sin especificar';
        const cantidad = parseFloat(venta.cantidad || 0).toFixed(2);
        const unidad = venta.unidadMedida || 'unidades';
        const total = parseFloat(venta.total || 0).toFixed(2);
        
        return `
            <tr>
                <td style="font-weight: 500;">${cliente}</td>
                <td>${hongo}</td>
                <td>${cantidad} ${unidad}</td>
                <td style="font-weight: 700; color: var(--color-success);">Q${total}</td>
            </tr>
        `;
    }).join('');
}
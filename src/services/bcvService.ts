/**
 * Servicio para consultar la Tasa Oficial del Banco Central de Venezuela (BCV)
 * para el día en curso.
 */

export interface BCVRateResponse {
  moneda: string;
  fuente: string;
  nombre: string;
  promedio: number;
  fechaActualizacion: string;
  error?: string;
}

export async function fetchOfficialBCVRate(): Promise<BCVRateResponse> {
  try {
    const response = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }

    const data = await response.json();
    if (data && typeof data.promedio === 'number' && data.promedio > 0) {
      const roundedPromedio = Math.round((data.promedio + Number.EPSILON) * 100) / 100;
      return {
        moneda: data.moneda || 'USD',
        fuente: 'BCV Oficial',
        nombre: data.nombre || 'Dólar BCV',
        promedio: roundedPromedio,
        fechaActualizacion: data.fechaActualizacion || new Date().toISOString(),
      };
    }
    throw new Error('Respuesta inválida de tasa BCV');
  } catch (err: any) {
    console.warn('No se pudo consultar API de BCV en vivo:', err);
    return {
      moneda: 'USD',
      fuente: 'BCV Oficial (Estimado)',
      nombre: 'Dólar BCV',
      promedio: 893.22,
      fechaActualizacion: new Date().toISOString(),
      error: err.message || 'Error de conexión',
    };
  }
}

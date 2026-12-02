import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface DefectRecordInput {
  code?: string;
  date?: string;
  type?: string;
  invoiceNumber?: string;
  customerName?: string;
  returnedProductName?: string;
  returnedSku?: string;
  returnedQuantity?: number;
  returnedSerials?: string[];
  defectCategory?: string;
  defectLabel?: string;
  damageNote?: string;
  replacementProductName?: string;
}

interface ReportSnapshotInput {
  todayDate?: string;
  exchangeRate?: number;
  periodHint?: string;
  summaryCounts?: Record<string, unknown>;
  sales?: unknown[];
  dailyCashRecords?: unknown[];
  products?: unknown[];
  ontUnits?: unknown[];
  movements?: unknown[];
  suppliers?: unknown[];
  customers?: unknown[];
  warrantyReturns?: unknown[];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/analyze-defects', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configúrela en Secrets para habilitar el análisis con IA.',
        });
      }

      const body = req.body as {
        question?: string;
        records?: DefectRecordInput[];
        periodLabel?: string;
      };

      const question = (body?.question || '').trim();
      const records = Array.isArray(body?.records) ? body.records : [];
      const periodLabel = body?.periodLabel || 'Historial completo';

      if (!question) {
        return res.status(400).json({ error: 'Debe escribir una pregunta para consultar.' });
      }

      if (records.length === 0) {
        return res.json({
          answer:
            'No existen registros de devoluciones o reemplazos en el período seleccionado para analizar. Registre primero una devolución o reemplazo en Ventas y Facturación -> Reemplazos / Devoluciones.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const defectCounts: Record<string, number> = {};
      const productCounts: Record<string, number> = {};
      let replacementsCount = 0;
      let returnsOnlyCount = 0;

      for (const r of records) {
        const dKey = r.defectLabel || r.defectCategory || 'Sin categoría';
        defectCounts[dKey] = (defectCounts[dKey] || 0) + (r.returnedQuantity || 1);

        const pKey = r.returnedProductName || 'Producto desconocido';
        productCounts[pKey] = (productCounts[pKey] || 0) + (r.returnedQuantity || 1);

        if (r.type === 'REEMPLAZO') replacementsCount += 1;
        else returnsOnlyCount += 1;
      }

      const compactRecords = records.slice(0, 120).map((r) => ({
        codigo: r.code,
        fecha: r.date ? r.date.slice(0, 10) : '',
        tipo: r.type,
        factura: r.invoiceNumber,
        producto: r.returnedProductName,
        sku: r.returnedSku,
        cantidad: r.returnedQuantity || 1,
        seriales: r.returnedSerials || [],
        defecto: r.defectLabel || r.defectCategory,
        notaDano: r.damageNote,
        reemplazadoPor: r.replacementProductName || 'N/A',
      }));

      const prompt = `Período consultado: ${periodLabel}
Total de registros analizados: ${records.length} (${replacementsCount} reemplazos, ${returnsOnlyCount} devoluciones sin reemplazo)
Conteo por tipo de defecto: ${JSON.stringify(defectCounts)}
Conteo por producto/modelo devuelto: ${JSON.stringify(productCounts)}

Detalle de devoluciones y reemplazos (con notas de por qué se dañó cada mercancía):
${JSON.stringify(compactRecords, null, 2)}

Pregunta del usuario:
"${question}"

Responde en español de forma clara, directa y útil para la gerencia y soporte técnico de un ISP (telecomunicaciones / fibra óptica). Incluye cifras exactas, porcentajes si aplica, menciona las causas reales descritas en las notas de daño, qué equipos/modelos concentran más fallas y recomendaciones prácticas si es pertinente.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Eres un analista técnico experto en control de calidad, garantías e inventario de equipos de telecomunicaciones (ONTs, routers, fuentes de poder, cableado de fibra óptica) para la empresa Redsurca S.A. Analiza exclusivamente los datos reales proporcionados de devoluciones y reemplazos. No inventes casos ni seriales que no aparezcan en los registros.',
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        return res.status(502).json({
          error: 'No se recibió respuesta de texto del modelo de IA. Intente nuevamente.',
        });
      }

      return res.json({ answer });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error en /api/ai/analyze-defects:', msg);
      return res.status(500).json({
        error: `No se pudo completar el análisis con IA: ${msg}`,
      });
    }
  });

  app.post('/api/ai/generate-report', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configúrela en Secrets para habilitar el Asistente IA de Reportes.',
        });
      }

      const body = req.body as {
        request?: string;
        snapshot?: ReportSnapshotInput;
      };

      const userRequest = (body?.request || '').trim();
      const snapshot = body?.snapshot || {};

      if (!userRequest) {
        return res.status(400).json({ error: 'Debe indicar qué reporte desea generar.' });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = `Fecha actual del sistema: ${snapshot.todayDate || new Date().toISOString().slice(0, 10)}
Tasa BCV vigente: ${snapshot.exchangeRate ?? 0} Bs/$
Alcance sugerido por el usuario: ${snapshot.periodHint || 'Según lo indique la solicitud'}

Resumen general precalculado del sistema:
${JSON.stringify(snapshot.summaryCounts || {}, null, 2)}

Registros reales de Ventas y Facturación (facturas emitidas):
${JSON.stringify(snapshot.sales || [])}

Registros reales de Cuadres de Caja Diarios y Entradas de Dinero (incluye mensualidades de internet, cobros por método y concepto):
${JSON.stringify(snapshot.dailyCashRecords || [])}

Catálogo real de Almacén & Productos:
${JSON.stringify(snapshot.products || [])}

Unidades ONT serializadas (disponibles, salidas facturadas, dañadas/devueltas):
${JSON.stringify(snapshot.ontUnits || [])}

Movimientos reales de Mercancía (entradas de compras y salidas facturadas):
${JSON.stringify(snapshot.movements || [])}

Proveedores registrados:
${JSON.stringify(snapshot.suppliers || [])}

Clientes registrados:
${JSON.stringify(snapshot.customers || [])}

Devoluciones y Reemplazos de Mercancía (defectos y notas de daño):
${JSON.stringify(snapshot.warrantyReturns || [])}

SOLICITUD DEL USUARIO:
"${userRequest}"

Instrucciones de generación:
1. Analiza exclusivamente los datos reales incluidos arriba. Nunca inventes facturas, montos, clientes, seriales ni productos.
2. Si el usuario pide un reporte del día / hoy, filtra por la fecha actual del sistema (${snapshot.todayDate || new Date().toISOString().slice(0, 10)}) salvo que indique otra fecha o período.
3. Si el usuario pide ventas o ingresos del día, incluye tanto facturas de Ventas y Facturación (estado PAGADA) como entradas registradas en Cuadres de Caja Diarios (mensualidades de internet y otros conceptos/métodos) si corresponden al período.
4. Organiza siempre el resultado como una lista/tabla clara y accionable en "rows", con encabezados consistentes en "columns" y exactamente la misma cantidad de elementos en cada "fields" de cada fila.
5. Si no hay registros que coincidan con lo solicitado, devuelve "rows": [] y explica claramente en "summary" que no se encontraron registros para ese criterio.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Eres el Asistente IA de Reportes Gerenciales y Operativos de Redsurca S.A. (empresa ISP de telecomunicaciones, fibra óptica y venta de equipos). Tu única tarea es generar reportes precisos en español a partir de los datos reales proporcionados en el JSON del sistema, presentando siempre los resultados de forma ordenada en listas y métricas exactas en USD y Bs. Prohibido inventar cifras, nombres o registros.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Título claro y profesional del reporte generado en español.',
              },
              subtitle: {
                type: Type.STRING,
                description: 'Período, alcance o criterio aplicado al reporte.',
              },
              summary: {
                type: Type.STRING,
                description: 'Resumen ejecutivo directo en español con totales reales y hallazgos principales.',
              },
              highlights: {
                type: Type.ARRAY,
                description: 'Hasta 4 indicadores clave resumidos (etiqueta y valor).',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['label', 'value'],
                },
              },
              columns: {
                type: Type.ARRAY,
                description: 'Entre 3 y 6 encabezados de columna para la vista tabular.',
                items: { type: Type.STRING },
              },
              rows: {
                type: Type.ARRAY,
                description: 'Lista estructurada de resultados del reporte. Vacío [] si no hay registros.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {
                      type: Type.STRING,
                      description: 'Título principal del ítem en la lista (ej. cliente, producto, factura o fecha).',
                    },
                    subtitle: {
                      type: Type.STRING,
                      description: 'Detalle secundario (ej. artículos, seriales, notas, método de pago).',
                    },
                    badge: {
                      type: Type.STRING,
                      description: 'Etiqueta corta de categoría o estado (ej. PAGADA, STOCK BAJO, REEMPLAZO, INTERNET).',
                    },
                    metric: {
                      type: Type.STRING,
                      description: 'Cifra principal destacada (ej. $45.00, 12 uds., 3 casos).',
                    },
                    fields: {
                      type: Type.ARRAY,
                      description: 'Valores de celda alineados exactamente en orden con columns.',
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'subtitle', 'badge', 'metric', 'fields'],
                },
              },
              notes: {
                type: Type.STRING,
                description: 'Observaciones adicionales o recomendaciones basadas únicamente en los datos reales.',
              },
            },
            required: ['title', 'subtitle', 'summary', 'highlights', 'columns', 'rows', 'notes'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'No se recibió respuesta del modelo de IA. Intente nuevamente.',
        });
      }

      let parsedReport: unknown;
      try {
        parsedReport = JSON.parse(rawText);
      } catch {
        return res.status(502).json({
          error: 'La respuesta del Asistente IA no tuvo el formato esperado. Intente reformular su consulta.',
        });
      }

      return res.json({ report: parsedReport });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Error en /api/ai/generate-report:', msg);
      return res.status(500).json({
        error: `No se pudo generar el reporte con IA: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base.endsWith('.webmanifest') ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor Redsurca S.A. escuchando en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar servidor:', err);
  process.exit(1);
});

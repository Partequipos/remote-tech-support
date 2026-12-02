import * as XLSX from 'xlsx';

export type KpiDetailRow = {
  mes: string;
  tecnicoId: string | null;
  tecnicoNombre: string;
  tecnicoEmail: string;
  ticketId: string;
  ticketCodigo: string;
  titulo: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  fechaApertura: string;
  fechaCierreORedireccion: string;
  estado: string;
  estadoLabel: string;
  redireccionadoA: string;
  tiempoAtencionHoras: number | null;
  marca: string;
  modelo: string;
  serial: string;
};

function sumHours(rows: KpiDetailRow[]): number {
  return rows.reduce((acc, row) => acc + (row.tiempoAtencionHoras ?? 0), 0);
}

function buildDetalleSheet(rows: KpiDetailRow[]): Record<string, unknown>[] {
  return rows.map(row => ({
    Mes: row.mes,
    Técnico: row.tecnicoNombre,
    'Email técnico': row.tecnicoEmail,
    'Ticket #': row.ticketCodigo,
    Título: row.titulo,
    Cliente: row.clienteNombre,
    'Email cliente': row.clienteEmail,
    'Fecha apertura': row.fechaApertura,
    'Fecha cierre / redirección': row.fechaCierreORedireccion,
    Estado: row.estadoLabel,
    'Redireccionado a': row.redireccionadoA || '',
    'Tiempo atención remota (horas)': row.tiempoAtencionHoras ?? '',
    Marca: row.marca,
    Modelo: row.modelo,
    Serial: row.serial,
  }));
}

function buildClientesSheet(rows: KpiDetailRow[]): Record<string, unknown>[] {
  return [...rows]
    .sort((a, b) => a.clienteNombre.localeCompare(b.clienteNombre, 'es'))
    .map(row => ({
      Cliente: row.clienteNombre,
      Email: row.clienteEmail,
      'Fecha apertura servicio': row.fechaApertura,
      'Tiempo duración (horas)': row.tiempoAtencionHoras ?? '',
      Estado: row.estadoLabel,
      'Cerrado / reasignado / redireccionado':
        row.estado === 'closed' ||
        row.estado === 'redirected' ||
        row.estado === 'resolved'
          ? row.estadoLabel
          : 'En curso',
      Técnico: row.tecnicoNombre,
      'Ticket #': row.ticketCodigo,
      Marca: row.marca,
      Modelo: row.modelo,
    }));
}

function buildTecnicosMesSheet(rows: KpiDetailRow[]): Record<string, unknown>[] {
  const map = new Map<
    string,
    { mes: string; tecnico: string; email: string; tickets: number; horas: number }
  >();

  for (const row of rows) {
    const key = `${row.mes}|${row.tecnicoId ?? row.tecnicoNombre}`;
    const current = map.get(key) ?? {
      mes: row.mes,
      tecnico: row.tecnicoNombre,
      email: row.tecnicoEmail,
      tickets: 0,
      horas: 0,
    };
    current.tickets += 1;
    current.horas += row.tiempoAtencionHoras ?? 0;
    map.set(key, current);
  }

  return Array.from(map.values())
    .sort((a, b) =>
      a.mes === b.mes
        ? a.tecnico.localeCompare(b.tecnico, 'es')
        : a.mes.localeCompare(b.mes)
    )
    .map(item => ({
      Mes: item.mes,
      Técnico: item.tecnico,
      Email: item.email,
      'Cantidad soportes': item.tickets,
      'Horas atención remota': Math.round(item.horas * 100) / 100,
    }));
}

function buildAgrupacionSheet(
  rows: KpiDetailRow[],
  field: 'marca' | 'modelo'
): Record<string, unknown>[] {
  const map = new Map<string, { tickets: number; horas: number }>();
  for (const row of rows) {
    const key = (row[field] || 'Sin dato').trim() || 'Sin dato';
    const current = map.get(key) ?? { tickets: 0, horas: 0 };
    current.tickets += 1;
    current.horas += row.tiempoAtencionHoras ?? 0;
    map.set(key, current);
  }

  const label = field === 'marca' ? 'Marca' : 'Modelo';
  return Array.from(map.entries())
    .sort((a, b) => b[1].tickets - a[1].tickets)
    .map(([name, stats]) => ({
      [label]: name,
      'Cantidad tickets': stats.tickets,
      'Horas atención remota': Math.round(stats.horas * 100) / 100,
    }));
}

function buildUsuariosSheet(rows: KpiDetailRow[]): Record<string, unknown>[] {
  const map = new Map<
    string,
    { nombre: string; email: string; tickets: number; horas: number }
  >();

  for (const row of rows) {
    const key = row.tecnicoId ?? row.tecnicoNombre;
    const current = map.get(key) ?? {
      nombre: row.tecnicoNombre,
      email: row.tecnicoEmail,
      tickets: 0,
      horas: 0,
    };
    current.tickets += 1;
    current.horas += row.tiempoAtencionHoras ?? 0;
    map.set(key, current);
  }

  return Array.from(map.values())
    .sort((a, b) => b.tickets - a.tickets)
    .map(item => ({
      'Usuario / técnico': item.nombre,
      Email: item.email,
      'Soportes realizados': item.tickets,
      'Horas totales atención remota': Math.round(item.horas * 100) / 100,
    }));
}

function appendSheet(
  workbook: XLSX.WorkBook,
  name: string,
  data: Record<string, unknown>[]
): void {
  const sheet = XLSX.utils.json_to_sheet(
    data.length > 0 ? data : [{ Info: 'Sin registros para los filtros aplicados' }]
  );
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

/** Genera y descarga el Excel de KPIs con el detalle solicitado. */
export function downloadKpiExcel(
  rows: KpiDetailRow[],
  fileName = 'kpis-soporte-remoto.xlsx'
): void {
  const workbook = XLSX.utils.book_new();

  appendSheet(workbook, 'Detalle por técnico', buildDetalleSheet(rows));
  appendSheet(workbook, 'Resumen técnico-mes', buildTecnicosMesSheet(rows));
  appendSheet(workbook, 'Clientes', buildClientesSheet(rows));
  appendSheet(workbook, 'Por marca', buildAgrupacionSheet(rows, 'marca'));
  appendSheet(workbook, 'Por modelo', buildAgrupacionSheet(rows, 'modelo'));
  appendSheet(workbook, 'Usuarios soporte', buildUsuariosSheet(rows));

  const resumen = [
    {
      'Total tickets': rows.length,
      'Horas atención remota': Math.round(sumHours(rows) * 100) / 100,
      'Técnicos con soportes': new Set(
        rows.map(r => r.tecnicoId ?? r.tecnicoNombre)
      ).size,
      'Clientes atendidos': new Set(rows.map(r => r.clienteId)).size,
    },
  ];
  appendSheet(workbook, 'Resumen', resumen);

  XLSX.writeFile(workbook, fileName);
}

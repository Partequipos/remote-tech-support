import {
  BarChart3,
  Download,
  Filter,
  Layers,
  Package,
  Tag,
  TrendingUp,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Bar,
  BarChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../atoms/Card';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { Spinner } from '../atoms/Spinner';
import { useAuth } from '../context/AuthContext';
import { ticketService, userService, type TicketKpisResponse } from '../services/api';
import type { User } from '../types';
import { downloadKpiExcel } from '../utils/kpiExcelExport';

const MARCAS = ['Case', 'Dynapac', 'Hitachi', 'Liugong', 'Okada', 'Yanmar'];

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'open', label: 'Abierto' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'redirected', label: 'Redireccionado' },
  { value: 'resolved', label: 'Resuelto' },
  { value: 'closed', label: 'Cerrado' },
  { value: 'cancelled', label: 'Cancelado' },
];

const STATUS_LABELS: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En progreso',
  redirected: 'Redireccionado',
  resolved: 'Resuelto',
  closed: 'Cerrado',
  cancelled: 'Cancelado',
  sin_estado: 'Sin estado',
};

/** Paleta alineada al tema (primary, secondary, success, warning y variaciones) */
const CHART_COLORS = [
  '#cf1b22', /* primary */
  '#50504f', /* secondary */
  '#166534', /* success */
  '#ea580c', /* warning */
  '#e63946', /* primary más claro */
  '#9a0f16', /* primary más oscuro */
  '#b3b3b3', /* muted */
  '#64748b', /* slate */
];

/** Etiqueta dibujada dentro del segmento de la torta para que no se corte */
function renderPieLabelInside(entry: {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  name?: string;
  value?: number;
}): React.ReactElement {
  const RADIAN = Math.PI / 180;
  const cx = entry.cx ?? 0;
  const cy = entry.cy ?? 0;
  const midAngle = entry.midAngle ?? 0;
  const innerRadius = entry.innerRadius ?? 0;
  const outerRadius = entry.outerRadius ?? 0;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  const text = entry.name != null && entry.value != null
    ? `${entry.name}: ${entry.value}`
    : String(entry.name ?? entry.value ?? '');
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fill="white"
      fontSize={10}
      fontWeight={500}
      stroke="rgba(0,0,0,0.2)"
      strokeWidth={1}
    >
      {text.length > 18 ? `${text.slice(0, 16)}…` : text}
    </text>
  );
}

function buildKpiFilterParams(filters: {
  dateFrom: string;
  dateTo: string;
  marca: string;
  modeloEquipo: string;
  status: string;
  technicianId: string;
}): Parameters<typeof ticketService.getTicketKpis>[0] {
  const params: Parameters<typeof ticketService.getTicketKpis>[0] = {};
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  if (filters.marca) params.marca = filters.marca;
  if (filters.modeloEquipo.trim()) params.modeloEquipo = filters.modeloEquipo.trim();
  if (filters.status !== 'all') params.status = filters.status;
  if (filters.technicianId !== 'all') params.technicianId = filters.technicianId;
  return params;
}

export const KPIPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [marca, setMarca] = useState('');
  const [modeloEquipo, setModeloEquipo] = useState('');
  const [status, setStatus] = useState('all');
  const [technicianId, setTechnicianId] = useState('all');
  const [technicians, setTechnicians] = useState<User[]>([]);
  const [kpis, setKpis] = useState<TicketKpisResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role === 'customer') {
      navigate('/', { replace: true });
    }
  }, [user?.role, navigate]);

  useEffect(() => {
    if (user?.role === 'customer') return;

    const loadTechnicians = async () => {
      try {
        const usersData = await userService.getUsers();
        const techs = usersData
          .filter(u => u.role === 'admin' || u.role === 'technician')
          .sort((a, b) => a.name.localeCompare(b.name));
        setTechnicians(techs);
      } catch {
        setTechnicians([]);
      }
    };
    loadTechnicians();
  }, [user?.role]);

  useEffect(() => {
    if (user?.role === 'customer') return;

    const fetchKpis = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await ticketService.getTicketKpis(
          buildKpiFilterParams({
            dateFrom,
            dateTo,
            marca,
            modeloEquipo,
            status,
            technicianId,
          })
        );
        setKpis(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Error al cargar indicadores'
        );
      } finally {
        setIsLoading(false);
      }
    };

    void fetchKpis();
  }, [user?.role, dateFrom, dateTo, marca, modeloEquipo, status, technicianId]);

  const handleApplyFilters = () => {
    // Re-fetch is triggered by useEffect when state changes
  };

  const handleClearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setMarca('');
    setModeloEquipo('');
    setStatus('all');
    setTechnicianId('all');
  };

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const detail = await ticketService.getTicketKpisDetail(
        buildKpiFilterParams({
          dateFrom,
          dateTo,
          marca,
          modeloEquipo,
          status,
          technicianId,
        })
      );
      const stamp = new Date().toISOString().slice(0, 10);
      downloadKpiExcel(detail.rows, `kpis-soporte-remoto-${stamp}.xlsx`);
      toast.success('Excel de KPIs descargado');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'No se pudo exportar el Excel de KPIs'
      );
    } finally {
      setIsExporting(false);
    }
  };

  if (user?.role === 'customer') {
    return null;
  }

  if (isLoading && !kpis) {
    return (
      <div className='flex items-center justify-center h-full'>
        <Spinner size='lg' />
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'>
        <h1 className='text-2xl font-bold'>Indicadores KPI</h1>
        <Button
          type='button'
          leftIcon={<Download size={16} />}
          onClick={() => {
            void handleExportExcel();
          }}
          disabled={isExporting || isLoading}
        >
          {isExporting ? 'Generando Excel...' : 'Exportar Excel'}
        </Button>
      </div>

      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center'>
            <Filter size={18} className='mr-2' />
            Filtros
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4'>
            <div className='space-y-2'>
              <label htmlFor='kpi-dateFrom' className='text-sm font-medium'>
                Fecha desde
              </label>
              <Input
                id='kpi-dateFrom'
                type='date'
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
              />
            </div>
            <div className='space-y-2'>
              <label htmlFor='kpi-dateTo' className='text-sm font-medium'>
                Fecha hasta
              </label>
              <Input
                id='kpi-dateTo'
                type='date'
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
              />
            </div>
            <div className='space-y-2'>
              <label htmlFor='kpi-marca' className='text-sm font-medium'>
                Marca
              </label>
              <Select
                id='kpi-marca'
                value={marca}
                onChange={e => setMarca(e.target.value)}
              >
                <option value=''>Todas</option>
                {MARCAS.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div className='space-y-2'>
              <label htmlFor='kpi-modelo' className='text-sm font-medium'>
                Modelo
              </label>
              <Input
                id='kpi-modelo'
                type='text'
                value={modeloEquipo}
                onChange={e => setModeloEquipo(e.target.value)}
                placeholder='Filtrar por modelo'
              />
            </div>
            <div className='space-y-2'>
              <label htmlFor='kpi-status' className='text-sm font-medium'>
                Estado
              </label>
              <Select
                id='kpi-status'
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                {STATUS_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className='space-y-2'>
              <label htmlFor='kpi-technician' className='text-sm font-medium'>
                Técnico
              </label>
              <Select
                id='kpi-technician'
                value={technicianId}
                onChange={e => setTechnicianId(e.target.value)}
              >
                <option value='all'>Todos</option>
                <option value='unassigned'>Sin asignar</option>
                {technicians.map(tech => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button type='button' onClick={handleApplyFilters} variant='outline'>
              Aplicar filtros
            </Button>
            <Button
              type='button'
              onClick={handleClearFilters}
              variant='ghost'
              className='text-muted-foreground hover:text-foreground'
            >
              Borrar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className='border-destructive'>
          <CardContent className='p-4 text-destructive'>{error}</CardContent>
        </Card>
      )}

      {kpis && (
        <>
          {/* Total - gráfico de barras + leyenda con cantidad */}
          <Card>
            <CardContent className='p-6'>
              <div className='flex flex-col sm:flex-row sm:items-center gap-6'>
                <div className='flex items-center space-x-4 shrink-0'>
                  <div className='h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center'>
                    <TrendingUp className='h-6 w-6 text-primary' />
                  </div>
                  <div>
                    <p className='text-sm font-medium text-muted-foreground'>
                      Total de tickets
                    </p>
                    <h3 className='text-3xl font-bold'>{kpis.total}</h3>
                  </div>
                </div>
                <div className='flex-1 min-h-[120px]'>
                  <ResponsiveContainer width='100%' height={120}>
                    <BarChart
                      data={[{ name: 'Total de tickets', total: kpis.total }]}
                      margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
                    >
                      <XAxis dataKey='name' tick={{ fontSize: 12 }} hide />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} domain={[0, Math.max(kpis.total, 1)]} />
                      <Tooltip formatter={(value: number | undefined) => [value ?? 0, 'Tickets']} />
                      <Bar dataKey='total' fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Por estado - gráfico de torta + leyendas con cantidades */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <BarChart3 size={18} className='mr-2' />
                Por estado
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(kpis.byStatus).length > 0 ? (
                <div className='flex flex-col lg:flex-row gap-6 items-start'>
                  <div className='w-full lg:max-w-[280px] h-[240px] shrink-0'>
                    <ResponsiveContainer width='100%' height='100%'>
                      <PieChart>
                        <Pie
                          data={Object.entries(kpis.byStatus)
                            .sort(([, a], [, b]) => b - a)
                            .map(([key, value], index) => ({
                              name: STATUS_LABELS[key] ?? key,
                              value,
                              fill: CHART_COLORS[index % CHART_COLORS.length],
                            }))}
                          cx='50%'
                          cy='50%'
                          innerRadius={50}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey='value'
                          label={renderPieLabelInside}
                          labelLine={false}
                        />
                        <Tooltip formatter={(value: number | undefined) => [value ?? 0, 'Tickets']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1'>
                    {Object.entries(kpis.byStatus)
                      .sort(([, a], [, b]) => b - a)
                      .map(([key, value]) => (
                        <div
                          key={key}
                          className='flex items-center justify-between p-3 rounded-md bg-muted/50'
                        >
                          <span className='text-sm font-medium'>
                            {STATUS_LABELS[key] ?? key}
                          </span>
                          <span className='text-lg font-bold'>{value}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <p className='text-sm text-muted-foreground'>
                  No hay datos por estado con los filtros aplicados.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Por marca - gráfico de torta + leyendas con cantidades */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Tag size={18} className='mr-2' />
                Por marca
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(kpis.byMarca).length > 0 ? (
                <div className='flex flex-col lg:flex-row gap-6 items-start'>
                  <div className='w-full lg:max-w-[280px] h-[240px] shrink-0'>
                    <ResponsiveContainer width='100%' height='100%'>
                      <PieChart>
                        <Pie
                          data={Object.entries(kpis.byMarca)
                            .sort(([, a], [, b]) => b - a)
                            .map(([key, value], index) => ({
                              name: key,
                              value,
                              fill: CHART_COLORS[index % CHART_COLORS.length],
                            }))}
                          cx='50%'
                          cy='50%'
                          innerRadius={50}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey='value'
                          label={renderPieLabelInside}
                          labelLine={false}
                        />
                        <Tooltip formatter={(value: number | undefined) => [value ?? 0, 'Tickets']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1'>
                    {Object.entries(kpis.byMarca)
                      .sort(([, a], [, b]) => b - a)
                      .map(([key, value]) => (
                        <div
                          key={key}
                          className='flex items-center justify-between p-3 rounded-md bg-muted/50'
                        >
                          <span className='text-sm font-medium'>{key}</span>
                          <span className='text-lg font-bold'>{value}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <p className='text-sm text-muted-foreground'>
                  No hay datos por marca con los filtros aplicados.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Por modelo - gráfico de torta + leyendas con cantidades */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Package size={18} className='mr-2' />
                Por modelo
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(kpis.byModelo).length > 0 ? (
                <>
                  <div className='flex flex-col lg:flex-row gap-6 items-start'>
                    <div className='w-full lg:max-w-[280px] h-[240px] shrink-0'>
                      <ResponsiveContainer width='100%' height='100%'>
                        <PieChart>
                          <Pie
                            data={Object.entries(kpis.byModelo)
                              .sort(([, a], [, b]) => b - a)
                              .slice(0, 24)
                              .map(([key, value], index) => ({
                                name: key,
                                value,
                                fill: CHART_COLORS[index % CHART_COLORS.length],
                              }))}
                            cx='50%'
                            cy='50%'
                            innerRadius={50}
                            outerRadius={90}
                            paddingAngle={2}
                            dataKey='value'
                            label={renderPieLabelInside}
                            labelLine={false}
                          />
                          <Tooltip formatter={(value: number | undefined) => [value ?? 0, 'Tickets']} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1'>
                      {Object.entries(kpis.byModelo)
                        .sort(([, a], [, b]) => b - a)
                        .slice(0, 24)
                        .map(([key, value]) => (
                          <div
                            key={key}
                            className='flex items-center justify-between p-3 rounded-md bg-muted/50'
                          >
                            <span className='text-sm font-medium truncate max-w-[180px]'>
                              {key}
                            </span>
                            <span className='text-lg font-bold shrink-0 ml-2'>
                              {value}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                  {Object.keys(kpis.byModelo).length > 24 && (
                    <p className='text-xs text-muted-foreground mt-2'>
                      Mostrando los 24 modelos con más tickets.
                    </p>
                  )}
                </>
              ) : (
                <p className='text-sm text-muted-foreground'>
                  No hay datos por modelo con los filtros aplicados.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Sistemas más comprometidos - gráfico de barras + leyendas */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center'>
                <Layers size={18} className='mr-2' />
                Sistemas más comprometidos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(kpis.bySistemas && Object.keys(kpis.bySistemas).length > 0) ? (
                <div className='flex flex-col lg:flex-row gap-6 items-start'>
                  <div className='w-full lg:max-w-[400px] min-h-[280px]'>
                    <ResponsiveContainer width='100%' height={320}>
                      <BarChart
                        layout='vertical'
                        data={Object.entries(kpis.bySistemas)
                          .sort(([, a], [, b]) => b - a)
                          .slice(0, 20)
                          .map(([name, count], index) => ({
                            name,
                            count,
                            fill: CHART_COLORS[index % CHART_COLORS.length],
                          }))}
                        margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                      >
                        <XAxis type='number' allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis
                          type='category'
                          dataKey='name'
                          width={180}
                          tick={{ fontSize: 10 }}
                          tickFormatter={v => (v.length > 22 ? `${v.slice(0, 20)}…` : v)}
                        />
                        <Tooltip
                          formatter={(value: number | undefined) => [value ?? 0, 'Tickets']}
                          labelFormatter={label => label}
                        />
                        <Bar dataKey='count' radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1'>
                    {Object.entries(kpis.bySistemas)
                      .sort(([, a], [, b]) => b - a)
                      .map(([key, value]) => (
                        <div
                          key={key}
                          className='flex items-center justify-between p-3 rounded-md bg-muted/50'
                        >
                          <span className='text-sm font-medium truncate max-w-[200px]'>
                            {key}
                          </span>
                          <span className='text-lg font-bold shrink-0 ml-2'>
                            {value}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <p className='text-sm text-muted-foreground'>
                  No hay datos de sistemas comprometidos con los filtros aplicados.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

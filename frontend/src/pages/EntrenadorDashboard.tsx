import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiPlus, FiRefreshCw, FiUsers, FiCalendar, FiActivity, FiFileText, FiSend } from 'react-icons/fi';
import Layout from '../components/Layout';
import StatusBadge from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';
import Button from '../components/ui/Button';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import ProgressBar from '../components/ui/ProgressBar';
import {
  miPerfil,
  listarMisHorarios,
  crearHorario,
  listarMisRutinas,
  crearRutina,
  listarClientesAsignados,
  registrarEvaluacionPeriodica,
  registrarEvaluacionInicial,
  historialEvaluaciones,
  progresoCliente,
  rutinasCliente,
  crearMetaParticular,
  crearMetaEps,
  metaCliente,
  mensajesEnviados,
  enviarMensaje,
  type Progreso,
  type Horario,
  type Entrenador,
  type Rutina,
  type ClienteAsignado,
  type EvaluacionFisica,
  type MetaFisica,
  type Mensaje,
} from '../services/entrenadorService';
import { isServerUnreachable, getApiErrorMessage, SERVER_UNREACHABLE_MESSAGE } from '../utils/apiError';
import {
  etiqueta,
  ETIQUETA_TIPO_CLIENTE,
  ETIQUETA_ORIGEN_ASIGNACION,
} from '../constants/labels';
import { formatearFecha, formatearHora, formatearNumero, hoyISO } from '../utils/format';
import { obtenerCuposGenerales } from '../services/configuracionService';

const CUPO_ENTRENADOR_POR_DEFECTO = 4;
const PRESION_RE = /^\d{2,3}\/\d{2,3}$/;

function esPresionValida(v: string) {
  return PRESION_RE.test(v.trim());
}

interface ErroresEvaluacion {
  peso?: string;
  talla?: string;
  porcentajeGrasa?: string;
  perimetroCintura?: string;
  perimetroCadera?: string;
  perimetroBrazo?: string;
  perimetroPierna?: string;
  presionArterial?: string;
  frecuenciaCardiaca?: string;
}

export default function EntrenadorDashboard() {
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState<Entrenador | null>(null);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [rutinas, setRutinas] = useState<Rutina[]>([]);
  const [clientes, setClientes] = useState<ClienteAsignado[]>([]);
  const [progreso, setProgreso] = useState<Progreso | null>(null);
  const [rutinasClienteSel, setRutinasClienteSel] = useState<Rutina[]>([]);
  const [historial, setHistorial] = useState<EvaluacionFisica[]>([]);
  const [meta, setMeta] = useState<MetaFisica | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [mensajeTexto, setMensajeTexto] = useState('');
  const [metaForm, setMetaForm] = useState({
    descripcion: '',
    objetivoClinico: '',
    observacionMedica: '',
    fechaObjetivo: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cupoMaximo, setCupoMaximo] = useState(CUPO_ENTRENADOR_POR_DEFECTO);

  const [agregando, setAgregando] = useState(false);
  const [clienteDoc, setClienteDoc] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [erroresEval, setErroresEval] = useState<ErroresEvaluacion>({});

  const [form, setForm] = useState({
    fechaDisponible: hoyISO(),
    horaInicio: '08:00',
    horaFin: '10:00',
  });
  const [rutinaForm, setRutinaForm] = useState({ nombre: '', descripcion: '', fechaVencimiento: '' });
  const [medForm, setMedForm] = useState({
    peso: '',
    talla: '',
    porcentajeGrasa: '',
    perimetroCintura: '',
    perimetroCadera: '',
    perimetroBrazo: '',
    perimetroPierna: '',
    presionArterial: '',
    frecuenciaCardiaca: '',
    observaciones: '',
    nivelDolor: '',
    movilidadArticular: '',
  });

  const clienteActivo = clientes.find((c) => String(c.numeroDocumento) === clienteDoc) ?? null;
  const ocupacion = clientes.length;
  const cupoLleno = ocupacion >= cupoMaximo;

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, h, r, c] = await Promise.all([
        miPerfil(),
        listarMisHorarios(),
        listarMisRutinas(),
        listarClientesAsignados(),
      ]);
      setPerfil(p);
      setHorarios(h);
      setRutinas(r);
      setClientes(c);
    } catch (err) {
      setError(
        isServerUnreachable(err)
          ? SERVER_UNREACHABLE_MESSAGE
          : getApiErrorMessage(err, 'No se pudieron cargar tus datos.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  // El cupo de clientes por entrenador es configurable por el administrador.
  useEffect(() => {
    obtenerCuposGenerales()
      .then((c) => setCupoMaximo(c.maxClientesPorEntrenador))
      .catch(() => setCupoMaximo(CUPO_ENTRENADOR_POR_DEFECTO));
  }, []);

  // Seguimiento del cliente seleccionado: progreso físico, rutinas, historial, meta y mensajes.
  const cargarSeguimiento = useCallback(async () => {
    if (!clienteDoc) {
      setProgreso(null);
      setRutinasClienteSel([]);
      setHistorial([]);
      setMeta(null);
      setMensajes([]);
      return;
    }
    const [p, r, h, m, msgs] = await Promise.allSettled([
      progresoCliente(Number(clienteDoc)),
      rutinasCliente(Number(clienteDoc)),
      historialEvaluaciones(Number(clienteDoc)),
      metaCliente(Number(clienteDoc)),
      mensajesEnviados(Number(clienteDoc)),
    ]);
    setProgreso(p.status === 'fulfilled' ? p.value : null);
    setRutinasClienteSel(r.status === 'fulfilled' ? r.value : []);
    setHistorial(h.status === 'fulfilled' ? h.value : []);
    const metaActual = m.status === 'fulfilled' ? m.value : null;
    setMeta(metaActual);
    setMetaForm((prev) => ({
      ...prev,
      descripcion: metaActual?.descripcion ?? '',
      objetivoClinico:
        metaActual?.descripcion?.replace(/^Objetivo clínico:\s*/, '') ?? '',
      observacionMedica: metaActual?.observacionMedica ?? '',
      fechaObjetivo: metaActual?.fechaObjetivo ?? '',
    }));
    setMensajes(msgs.status === 'fulfilled' ? msgs.value : []);
  }, [clienteDoc]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarSeguimiento();
  }, [cargarSeguimiento]);

  const elegirCliente = (doc: string) => {
    setClienteDoc(doc);
  };

  const agregarHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.horaFin <= form.horaInicio) {
      toast.error('La hora de fin debe ser posterior a la de inicio');
      return;
    }
    setGuardando(true);
    try {
      await crearHorario({
        fechaDisponible: form.fechaDisponible,
        horaInicio: `${form.horaInicio}:00`,
        horaFin: `${form.horaFin}:00`,
      });
      toast.success('Horario creado');
      setAgregando(false);
      cargar();
      void cargarSeguimiento();
    } catch (err) {
      toast.error(
        isServerUnreachable(err)
          ? SERVER_UNREACHABLE_MESSAGE
          : getApiErrorMessage(err, 'No se pudo crear el horario')
      );
    } finally {
      setGuardando(false);
    }
  };

  const crearRutinaCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteActivo) {
      toast.error('Selecciona uno de tus clientes asignados');
      return;
    }
    const target = clienteActivo;
    setGuardando(true);
    try {
      await crearRutina(target.numeroDocumento, {
        nombre: rutinaForm.nombre,
        descripcion: rutinaForm.descripcion,
        fechaVencimiento: rutinaForm.fechaVencimiento,
      });
      toast.success(`Rutina creada para ${target.nombreCompleto}`);
      setRutinaForm({ nombre: '', descripcion: '', fechaVencimiento: '' });
      cargar();
      void cargarSeguimiento();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo crear la rutina'));
    } finally {
      setGuardando(false);
    }
  };

  const registrarEvaluacionCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteActivo) {
      toast.error('Selecciona uno de tus clientes asignados');
      return;
    }
    const target = clienteActivo;
    const errores: ErroresEvaluacion = {};
    const numero = (v: string) => Number(v);

    if (!medForm.peso || numero(medForm.peso) <= 0) errores.peso = 'Debe ser mayor que 0';
    if (!medForm.talla || numero(medForm.talla) < 100 || numero(medForm.talla) > 300) errores.talla = 'Debe estar entre 100 y 300 cm';
    if (!medForm.porcentajeGrasa || numero(medForm.porcentajeGrasa) < 0 || numero(medForm.porcentajeGrasa) > 70) errores.porcentajeGrasa = 'Debe estar entre 0 y 70 %';
    if (!medForm.perimetroCintura || numero(medForm.perimetroCintura) <= 0) errores.perimetroCintura = 'Debe ser mayor que 0';
    if (!medForm.perimetroCadera || numero(medForm.perimetroCadera) <= 0) errores.perimetroCadera = 'Debe ser mayor que 0';
    if (!medForm.perimetroBrazo || numero(medForm.perimetroBrazo) <= 0) errores.perimetroBrazo = 'Debe ser mayor que 0';
    if (!medForm.perimetroPierna || numero(medForm.perimetroPierna) <= 0) errores.perimetroPierna = 'Debe ser mayor que 0';
    if (!esPresionValida(medForm.presionArterial)) errores.presionArterial = 'Formato 120/80';
    if (!medForm.frecuenciaCardiaca || numero(medForm.frecuenciaCardiaca) < 20 || numero(medForm.frecuenciaCardiaca) > 250) errores.frecuenciaCardiaca = 'Debe estar entre 20 y 250 lpm';

    if (Object.values(errores).some(Boolean)) {
      setErroresEval(errores);
      toast.error('Revisa las medidas marcadas en rojo');
      return;
    }
    setErroresEval({});

    setGuardando(true);
    try {
      // Primera evaluación del cliente -> inicial; si ya tiene, -> periódica.
      const historial = await historialEvaluaciones(target.numeroDocumento);
      const medidas = {
        peso: numero(medForm.peso),
        talla: numero(medForm.talla) / 100,
        porcentajeGrasa: numero(medForm.porcentajeGrasa),
        perimetroCintura: numero(medForm.perimetroCintura),
        perimetroCadera: numero(medForm.perimetroCadera),
        perimetroBrazo: numero(medForm.perimetroBrazo),
        perimetroPierna: numero(medForm.perimetroPierna),
        presionArterial: medForm.presionArterial.trim(),
        frecuenciaCardiaca: numero(medForm.frecuenciaCardiaca),
        observaciones: medForm.observaciones.trim() || undefined,
        nivelDolor: medForm.nivelDolor !== '' ? numero(medForm.nivelDolor) : undefined,
        movilidadArticular: medForm.movilidadArticular !== '' ? numero(medForm.movilidadArticular) : undefined,
      };
      if (historial.length === 0) {
        await registrarEvaluacionInicial(target.numeroDocumento, medidas);
        toast.success(`Evaluación inicial registrada para ${target.nombreCompleto}`);
      } else {
        await registrarEvaluacionPeriodica(target.numeroDocumento, medidas);
        toast.success(`Evaluación periódica registrada para ${target.nombreCompleto}`);
      }
      setMedForm({
        peso: '', talla: '', porcentajeGrasa: '', perimetroCintura: '',
        perimetroCadera: '', perimetroBrazo: '', perimetroPierna: '',
        presionArterial: '', frecuenciaCardiaca: '',
        observaciones: '', nivelDolor: '', movilidadArticular: '',
      });
      cargar();
      void cargarSeguimiento();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo registrar la evaluación'));
    } finally {
      setGuardando(false);
    }
  };

  const guardarMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteActivo) {
      toast.error('Selecciona uno de tus clientes asignados');
      return;
    }
    const esEps = clienteActivo.tipoDeCliente === 'BENEFICIARIO_EPS';
    if (esEps) {
      if (!metaForm.objetivoClinico.trim()) {
        toast.error('El objetivo clínico es obligatorio para un beneficiario EPS');
        return;
      }
    } else {
      if (!metaForm.descripcion.trim()) {
        toast.error('La descripción de la meta es obligatoria');
        return;
      }
      if (!metaForm.fechaObjetivo) {
        toast.error('Indica la fecha objetivo de la meta');
        return;
      }
    }
    setGuardando(true);
    try {
      if (esEps) {
        await crearMetaEps(clienteActivo.numeroDocumento, {
          objetivoClinico: metaForm.objetivoClinico.trim(),
          observacionMedica: metaForm.observacionMedica.trim() || undefined,
          fechaObjetivo: metaForm.fechaObjetivo || undefined,
        });
      } else {
        await crearMetaParticular(clienteActivo.numeroDocumento, {
          descripcion: metaForm.descripcion.trim(),
          fechaObjetivo: metaForm.fechaObjetivo,
        });
      }
      toast.success(
        meta ? 'Meta actualizada' : `Meta registrada para ${clienteActivo.nombreCompleto}`
      );
      void cargarSeguimiento();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo guardar la meta'));
    } finally {
      setGuardando(false);
    }
  };

  const enviarMensajeCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteActivo) {
      toast.error('Selecciona uno de tus clientes asignados');
      return;
    }
    if (!mensajeTexto.trim()) {
      toast.error('Escribe el mensaje antes de enviarlo');
      return;
    }
    setGuardando(true);
    try {
      await enviarMensaje(clienteActivo.numeroDocumento, mensajeTexto.trim());
      toast.success(`Mensaje enviado a ${clienteActivo.nombreCompleto}`);
      setMensajeTexto('');
      void cargarSeguimiento();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo enviar el mensaje'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Layout title="Panel de Entrenador" description="Tus clientes asignados, horarios, rutinas y evaluaciones">
      {loading ? (
        <LoadingState message="Cargando tu panel..." filas={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void cargar()} />
      ) : (
        <div className="space-y-6">
          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-gray-800">
              Bienvenido, {perfil?.nombreCompleto ?? 'entrenador'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Documento {perfil?.numeroDeDocumento ? formatearNumero(perfil.numeroDeDocumento) : '—'} ·
              gestionas horarios, rutinas y seguimiento físico de tus clientes.
            </p>
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold text-gray-800">
                <FiUsers aria-hidden="true" /> Mis clientes ({ocupacion})
              </h3>
              <div className="min-w-[180px] flex-1 sm:max-w-xs">
                <ProgressBar
                  value={ocupacion}
                  max={cupoMaximo}
                  label="Cupo de clientes activos"
                  tone={cupoLleno ? 'red' : ocupacion >= Math.ceil(cupoMaximo * 0.75) ? 'amber' : 'green'}
                />
              </div>
            </div>
            {cupoLleno && (
              <p role="note" className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                Tienes el cupo completo ({ocupacion}/{cupoMaximo}). No puedes recibir nuevos
                clientes hasta que uno deje de estar activo.
              </p>
            )}
            {clientes.length === 0 ? (
              <EmptyState
                title="Sin clientes asignados"
                message="Cuando te asignen un cliente (primer mes o servicio Plus), aparecerá aquí para crear rutinas y registrar evaluaciones."
              />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {clientes.map((c) => (
                  <li key={c.numeroDocumento}>
                    <button
                      type="button"
                      onClick={() => elegirCliente(String(c.numeroDocumento))}
                      aria-pressed={clienteDoc === String(c.numeroDocumento)}
                      aria-label={`Usar a ${c.nombreCompleto} en la gestión de abajo`}
                      className={`w-full rounded-md border p-3 text-left transition [&:focus-visible]:outline-none [&:focus-visible]:ring-2 [&:focus-visible]:ring-blue-500 ${
                        clienteDoc === String(c.numeroDocumento)
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50'
                      }`}
                    >
                      <p className="font-medium text-gray-800">{c.nombreCompleto}</p>
                      <p className="text-xs text-gray-500">
                        {formatearNumero(c.numeroDocumento)} · {etiqueta(ETIQUETA_TIPO_CLIENTE, c.tipoDeCliente)}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                        <StatusBadge tone={c.origen === 'PLUS' ? 'blue' : 'gray'}>
                          {etiqueta(ETIQUETA_ORIGEN_ASIGNACION, c.origen)}
                        </StatusBadge>
                        desde {formatearFecha(c.fechaAsignacion)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold text-gray-800">
                <FiCalendar aria-hidden="true" /> Mis horarios
              </h3>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => void cargar()}>
                  <FiRefreshCw aria-hidden="true" /> Actualizar
                </Button>
                <Button size="sm" onClick={() => setAgregando((v) => !v)} aria-expanded={agregando}>
                  <FiPlus aria-hidden="true" /> Nuevo horario
                </Button>
              </div>
            </div>

            {agregando && (
              <form onSubmit={agregarHorario} className="mb-4 grid gap-3 rounded-md bg-gray-50 p-4 sm:grid-cols-4">
                <Field label="Fecha" htmlFor="horario-fecha" required>
                  <Input
                    id="horario-fecha"
                    type="date"
                    required
                    value={form.fechaDisponible}
                    onChange={(e) => setForm({ ...form, fechaDisponible: e.target.value })}
                  />
                </Field>
                <Field label="Hora de inicio" htmlFor="horario-inicio" required>
                  <Input
                    id="horario-inicio"
                    type="time"
                    required
                    value={form.horaInicio}
                    onChange={(e) => setForm({ ...form, horaInicio: e.target.value })}
                  />
                </Field>
                <Field label="Hora de fin" htmlFor="horario-fin" required help="Debe ser posterior al inicio">
                  <Input
                    id="horario-fin"
                    type="time"
                    required
                    value={form.horaFin}
                    onChange={(e) => setForm({ ...form, horaFin: e.target.value })}
                  />
                </Field>
                <div className="flex items-end">
                  <Button type="submit" variant="success" className="w-full" loading={guardando}>
                    Guardar
                  </Button>
                </div>
              </form>
            )}

            {horarios.length === 0 ? (
              <EmptyState
                title="Todavía no declaraste horarios"
                message="Crea tu primer horario para que tus clientes puedan reservarlo desde su portal."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <caption className="sr-only">Mis horarios declarados</caption>
                  <thead className="bg-gray-50">
                    <tr>
                      {['Fecha', 'Inicio', 'Fin', 'Estado'].map((h) => (
                        <th key={h} scope="col" className="px-3 py-2 text-left text-xs font-medium uppercase text-gray-500">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {horarios.map((h) => (
                      <tr key={h.id} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-sm">{formatearFecha(h.fechaDisponible)}</td>
                        <td className="px-3 py-2 text-sm">{formatearHora(h.horaInicio)}</td>
                        <td className="px-3 py-2 text-sm">{formatearHora(h.horaFin)}</td>
                        <td className="px-3 py-2">
                          <StatusBadge tone={h.disponible ? 'green' : 'gray'}>
                            {h.disponible ? 'Disponible' : 'Asignado'}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 font-semibold text-gray-800">Mis rutinas</h3>
            {rutinas.length === 0 ? (
              <EmptyState
                title="Todavía no has creado rutinas"
                message="Crea una rutina para uno de tus clientes asignados en la sección de abajo."
              />
            ) : (
              <ul className="space-y-3">
                {rutinas.map((r) => (
                  <li key={r.idRutina} className="border-l-4 border-blue-500 pl-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-800">{r.nombre}</p>
                      <StatusBadge tone={r.activa ? 'green' : 'gray'}>{r.activa ? 'Activa' : 'Vencida'}</StatusBadge>
                    </div>
                    <p className="text-sm text-gray-600">{r.descripcion}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      Creada {formatearFecha(r.fechaCreacion)} · vence {formatearFecha(r.fechaVencimiento)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="mb-1 flex items-center gap-2 font-semibold text-gray-800">
              <FiActivity aria-hidden="true" /> Gestionar cliente
            </h3>
            <p className="mb-4 text-sm text-gray-500">
              Elige uno de tus clientes asignados (se llena al hacer clic en la lista de arriba) y
              crea su rutina o registra una evaluación.
            </p>

            <Field
              label="Cliente asignado"
              htmlFor="cliente-select"
              help={clienteActivo ? `Seleccionado: ${clienteActivo.nombreCompleto}` : 'Elige de la lista de tus clientes asignados'}
            >
              <Select
                id="cliente-select"
                value={clienteDoc}
                onChange={(e) => elegirCliente(e.target.value)}
              >
                <option value="">Selecciona un cliente</option>
                {clientes.map((c) => (
                  <option key={c.numeroDocumento} value={c.numeroDocumento}>
                    {c.nombreCompleto} — {formatearNumero(c.numeroDocumento)}
                  </option>
                ))}
              </Select>
            </Field>

            {clientes.length === 0 && (
              <p className="mt-3 text-sm text-gray-500 italic">
                No tienes clientes asignados: las acciones de abajo aparecerán cuando tengas alguno.
              </p>
            )}

            <div className={`mt-4 grid gap-4 lg:grid-cols-2 ${clientes.length === 0 ? 'opacity-50' : ''}`}>
              <form
                onSubmit={crearRutinaCliente}
                className={`space-y-3 rounded-md border border-gray-200 p-4 ${clientes.length === 0 ? 'pointer-events-none' : ''}`}
                aria-disabled={clientes.length === 0}
              >
                <h4 className="font-medium text-gray-800">Nueva rutina</h4>
                <Field label="Nombre de la rutina" htmlFor="rutina-nombre" required>
                  <Input
                    id="rutina-nombre"
                    type="text"
                    value={rutinaForm.nombre}
                    onChange={(e) => setRutinaForm({ ...rutinaForm, nombre: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Descripción" htmlFor="rutina-desc" required>
                  <Input
                    id="rutina-desc"
                    type="text"
                    value={rutinaForm.descripcion}
                    onChange={(e) => setRutinaForm({ ...rutinaForm, descripcion: e.target.value })}
                    required
                  />
                </Field>
                <Field label="Fecha de vencimiento" htmlFor="rutina-fecha" required help="Cuándo expira esta rutina">
                  <Input
                    id="rutina-fecha"
                    type="date"
                    value={rutinaForm.fechaVencimiento}
                    onChange={(e) => setRutinaForm({ ...rutinaForm, fechaVencimiento: e.target.value })}
                    required
                  />
                </Field>
                <Button type="submit" loading={guardando} disabled={clientes.length === 0}>
                  Crear rutina
                </Button>
              </form>

              <form
                onSubmit={registrarEvaluacionCliente}
                className={`space-y-3 rounded-md border border-gray-200 p-4 ${clientes.length === 0 ? 'pointer-events-none' : ''}`}
                aria-disabled={clientes.length === 0}
                noValidate
              >
                <h4 className="font-medium text-gray-800">Registrar evaluación</h4>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Peso (kg)" htmlFor="eval-peso" required error={erroresEval.peso}>
                    <Input id="eval-peso" type="number" step="any" inputMode="decimal" value={medForm.peso} onChange={(e) => setMedForm({ ...medForm, peso: e.target.value })} required error={!!erroresEval.peso} />
                  </Field>
                  <Field label="Altura (cm)" htmlFor="eval-talla" required error={erroresEval.talla} help="Entre 100 y 300 cm">
                    <Input id="eval-talla" type="number" min={100} max={300} step="1" inputMode="numeric" placeholder="170" value={medForm.talla} onChange={(e) => setMedForm({ ...medForm, talla: e.target.value })} required error={!!erroresEval.talla} />
                  </Field>
                  <Field label="Grasa (%)" htmlFor="eval-grasa" required error={erroresEval.porcentajeGrasa}>
                    <Input id="eval-grasa" type="number" step="any" inputMode="decimal" value={medForm.porcentajeGrasa} onChange={(e) => setMedForm({ ...medForm, porcentajeGrasa: e.target.value })} required error={!!erroresEval.porcentajeGrasa} />
                  </Field>
                  <Field label="Cintura (cm)" htmlFor="eval-cintura" required error={erroresEval.perimetroCintura}>
                    <Input id="eval-cintura" type="number" step="any" inputMode="decimal" value={medForm.perimetroCintura} onChange={(e) => setMedForm({ ...medForm, perimetroCintura: e.target.value })} required error={!!erroresEval.perimetroCintura} />
                  </Field>
                  <Field label="Cadera (cm)" htmlFor="eval-cadera" required error={erroresEval.perimetroCadera}>
                    <Input id="eval-cadera" type="number" step="any" inputMode="decimal" value={medForm.perimetroCadera} onChange={(e) => setMedForm({ ...medForm, perimetroCadera: e.target.value })} required error={!!erroresEval.perimetroCadera} />
                  </Field>
                  <Field label="Brazo (cm)" htmlFor="eval-brazo" required error={erroresEval.perimetroBrazo}>
                    <Input id="eval-brazo" type="number" step="any" inputMode="decimal" value={medForm.perimetroBrazo} onChange={(e) => setMedForm({ ...medForm, perimetroBrazo: e.target.value })} required error={!!erroresEval.perimetroBrazo} />
                  </Field>
                  <Field label="Pierna (cm)" htmlFor="eval-pierna" required error={erroresEval.perimetroPierna}>
                    <Input id="eval-pierna" type="number" step="any" inputMode="decimal" value={medForm.perimetroPierna} onChange={(e) => setMedForm({ ...medForm, perimetroPierna: e.target.value })} required error={!!erroresEval.perimetroPierna} />
                  </Field>
                  <Field label="Presión arterial" htmlFor="eval-presion" required help="Formato 120/80" error={erroresEval.presionArterial}>
                    <Input id="eval-presion" type="text" inputMode="numeric" placeholder="120/80" value={medForm.presionArterial} onChange={(e) => setMedForm({ ...medForm, presionArterial: e.target.value })} required error={!!erroresEval.presionArterial} />
                  </Field>
                  <Field label="Frecuencia cardíaca (lpm)" htmlFor="eval-fc" required error={erroresEval.frecuenciaCardiaca}>
                    <Input id="eval-fc" type="number" inputMode="numeric" value={medForm.frecuenciaCardiaca} onChange={(e) => setMedForm({ ...medForm, frecuenciaCardiaca: e.target.value })} required error={!!erroresEval.frecuenciaCardiaca} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nivel de dolor (0-10, opcional)" htmlFor="eval-dolor" help="Útil para seguimiento EPS">
                    <Input id="eval-dolor" type="number" min={0} max={10} inputMode="numeric" value={medForm.nivelDolor} onChange={(e) => setMedForm({ ...medForm, nivelDolor: e.target.value })} />
                  </Field>
                  <Field label="Movilidad articular (opcional)" htmlFor="eval-movilidad" help="Escala definida por el entrenador">
                    <Input id="eval-movilidad" type="number" min={0} inputMode="numeric" value={medForm.movilidadArticular} onChange={(e) => setMedForm({ ...medForm, movilidadArticular: e.target.value })} />
                  </Field>
                </div>
                <Field label="Observaciones (opcional)" htmlFor="eval-obs">
                  <Textarea id="eval-obs" rows={2} value={medForm.observaciones} onChange={(e) => setMedForm({ ...medForm, observaciones: e.target.value })} placeholder="Notas de la evaluación" />
                </Field>
                <Button type="submit" loading={guardando} disabled={clientes.length === 0}>
                  Registrar evaluación
                </Button>
              </form>
            </div>
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-gray-800">Seguimiento del cliente</h3>
              {clienteActivo?.tipoDeCliente === 'BENEFICIARIO_EPS' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/reporte-eps/${clienteActivo.numeroDocumento}`)}
                >
                  <FiFileText aria-hidden="true" /> Reporte EPS
                </Button>
              )}
            </div>
            <p className="mb-4 text-sm text-gray-500">
              Progreso físico, historial de evaluaciones y rutinas activas del cliente seleccionado.
            </p>
            {!clienteActivo ? (
              <EmptyState
                title="Selecciona un cliente"
                message="Cuando elijas un cliente de la sección anterior verás aquí su progreso y rutinas."
              />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-gray-200 bg-white p-4">
                    <p className="text-sm text-gray-500">Peso perdido</p>
                    <p className="mt-1 text-2xl font-bold text-gray-800">
                      {(progreso?.pesoPerdido ?? 0) > 0 ? `${progreso?.pesoPerdido.toFixed(1)} kg` : '0 kg'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-white p-4">
                    <p className="text-sm text-gray-500">IMC actual</p>
                    <p className="mt-1 text-2xl font-bold text-gray-800">
                      {progreso?.imcActual?.toFixed(2) ?? '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-white p-4">
                    <p className="text-sm text-gray-500">Grasa corporal</p>
                    <p className="mt-1 text-2xl font-bold text-gray-800">
                      {progreso?.porcentajeGrasaActual != null ? `${progreso.porcentajeGrasaActual}%` : '—'}
                    </p>
                  </div>
                </div>
                {progreso?.mensaje && (
                  <p className="mt-2 text-xs text-gray-500">{progreso.mensaje}</p>
                )}
                <div className="mt-4">
                  <h4 className="font-medium text-gray-800">Rutinas activas</h4>
                  {rutinasClienteSel.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">Este cliente todavía no tiene rutinas activas.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {rutinasClienteSel.map((r) => (
                        <li key={r.idRutina} className="border-l-4 border-blue-500 pl-3">
                          <p className="font-medium text-gray-800">{r.nombre}</p>
                          <p className="text-sm text-gray-600">{r.descripcion}</p>
                          <p className="mt-1 text-xs text-gray-500">Vence {formatearFecha(r.fechaVencimiento)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-6">
                  <h4 className="font-medium text-gray-800">Historial de evaluaciones</h4>
                  {historial.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">
                      Este cliente todavía no tiene evaluaciones físicas registradas.
                    </p>
                  ) : (
                    <div className="mt-2 overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <caption className="sr-only">Historial de evaluaciones físicas</caption>
                        <thead className="bg-gray-50">
                          <tr>
                            {['Fecha', 'Peso', 'IMC', 'Grasa', 'Cintura', 'Pierna', 'Presión'].map((h) => (
                              <th
                                key={h}
                                scope="col"
                                className="px-3 py-2 text-left text-xs font-medium uppercase text-gray-500"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {historial.map((ev) => (
                            <tr key={ev.id} className="hover:bg-gray-50">
                              <td className="px-3 py-2 text-sm">{formatearFecha(ev.fechaEvaluacion)}</td>
                              <td className="px-3 py-2 text-sm">{ev.peso} kg</td>
                              <td className="px-3 py-2 text-sm">{ev.imc?.toFixed(2)}</td>
                              <td className="px-3 py-2 text-sm">{ev.porcentajeGrasa}%</td>
                              <td className="px-3 py-2 text-sm">{ev.perimetroCintura} cm</td>
                              <td className="px-3 py-2 text-sm">
                                {ev.perimetroPierna != null ? `${ev.perimetroPierna} cm` : '—'}
                              </td>
                              <td className="px-3 py-2 text-sm">{ev.presionArterial}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="mb-1 font-semibold text-gray-800">Meta del cliente</h3>
            <p className="mb-4 text-sm text-gray-500">
              {meta
                ? 'Ya existe una meta vigente: al guardar se actualiza.'
                : 'Define el objetivo físico del cliente seleccionado.'}
            </p>
            {!clienteActivo ? (
              <EmptyState
                title="Selecciona un cliente"
                message="La meta se registra sobre el cliente que elijas en la sección de arriba."
              />
            ) : (
              <>
                {meta && (
                  <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <p className="font-medium">
                      {clienteActivo.tipoDeCliente === 'BENEFICIARIO_EPS'
                        ? meta.descripcion
                        : meta.descripcion}
                    </p>
                    {meta.observacionMedica && (
                      <p className="mt-1 text-emerald-800">{meta.observacionMedica}</p>
                    )}
                    {meta.fechaObjetivo && (
                      <p className="mt-1 text-xs text-emerald-700">
                        Fecha objetivo: {formatearFecha(meta.fechaObjetivo)}
                      </p>
                    )}
                  </div>
                )}
                <form onSubmit={guardarMeta} className="space-y-3">
                  {clienteActivo.tipoDeCliente === 'BENEFICIARIO_EPS' ? (
                    <>
                      <Field label="Objetivo clínico" htmlFor="meta-objetivo" required>
                        <Input
                          id="meta-objetivo"
                          type="text"
                          value={metaForm.objetivoClinico}
                          onChange={(e) => setMetaForm({ ...metaForm, objetivoClinico: e.target.value })}
                          placeholder="Ej: recuperar movilidad de rodilla"
                          required
                        />
                      </Field>
                      <Field label="Observación médica" htmlFor="meta-observacion">
                        <Textarea
                          id="meta-observacion"
                          rows={2}
                          value={metaForm.observacionMedica}
                          onChange={(e) => setMetaForm({ ...metaForm, observacionMedica: e.target.value })}
                        />
                      </Field>
                    </>
                  ) : (
                    <Field label="Descripción de la meta" htmlFor="meta-descripcion" required>
                      <Input
                        id="meta-descripcion"
                        type="text"
                        value={metaForm.descripcion}
                        onChange={(e) => setMetaForm({ ...metaForm, descripcion: e.target.value })}
                        placeholder="Ej: reducir 5 kg en tres meses"
                        required
                      />
                    </Field>
                  )}
                  <Field
                    label="Fecha objetivo"
                    htmlFor="meta-fecha"
                    required={clienteActivo.tipoDeCliente !== 'BENEFICIARIO_EPS'}
                  >
                    <Input
                      id="meta-fecha"
                      type="date"
                      value={metaForm.fechaObjetivo}
                      onChange={(e) => setMetaForm({ ...metaForm, fechaObjetivo: e.target.value })}
                      required={clienteActivo.tipoDeCliente !== 'BENEFICIARIO_EPS'}
                    />
                  </Field>
                  <Button type="submit" loading={guardando}>
                    {meta ? 'Actualizar meta' : 'Guardar meta'}
                  </Button>
                </form>
              </>
            )}
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h3 className="mb-1 font-semibold text-gray-800">Mensajes al cliente</h3>
            <p className="mb-4 text-sm text-gray-500">
              Envía recomendaciones o recordatorios; el cliente los verá en su panel y podrá marcarlos
              como leídos.
            </p>
            {!clienteActivo ? (
              <EmptyState
                title="Selecciona un cliente"
                message="Los mensajes se envían al cliente que elijas en la sección de arriba."
              />
            ) : (
              <>
                <form onSubmit={enviarMensajeCliente} className="space-y-3">
                  <Field label="Mensaje" htmlFor="mensaje-texto" required>
                    <Textarea
                      id="mensaje-texto"
                      rows={3}
                      value={mensajeTexto}
                      onChange={(e) => setMensajeTexto(e.target.value)}
                      placeholder="Ej: recuerda hidratarte antes de la sesión"
                      required
                    />
                  </Field>
                  <Button type="submit" loading={guardando}>
                    <FiSend aria-hidden="true" /> Enviar mensaje
                  </Button>
                </form>

                <div className="mt-4">
                  <h4 className="font-medium text-gray-800">Mensajes enviados</h4>
                  {mensajes.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">Todavía no has enviado mensajes a este cliente.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {mensajes.map((m) => (
                        <li key={m.id} className="rounded-md border border-gray-200 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-gray-500">
                              {formatearFecha(m.fechaEnvio)} · {formatearHora(m.horaEnvio)}
                            </p>
                            <StatusBadge tone={m.leido ? 'green' : 'amber'}>
                              {m.leido ? 'Leído' : 'Sin leer'}
                            </StatusBadge>
                          </div>
                          <p className="mt-1 text-sm text-gray-700">{m.contenido}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </Layout>
  );
}

import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';
import HelpTip from '../components/ui/HelpTip';
import { Field, Input } from '../components/ui/Field';
import StatusBadge from '../components/ui/StatusBadge';
import {
  obtenerCupos,
  actualizarCupos,
  type CuposSistema,
} from '../services/configuracionService';
import { listarUsuarios, type UsuarioSistema } from '../services/usuarioSistemaService';
import {
  isServerUnreachable,
  getApiErrorMessage,
  SERVER_UNREACHABLE_MESSAGE,
} from '../utils/apiError';
import toast from 'react-hot-toast';
import { FiSave, FiRefreshCw } from 'react-icons/fi';

type CampoNumero = keyof CuposSistema;

const CAMPOS: {
  key: CampoNumero;
  label: string;
  ayuda: string;
}[] = [
  {
    key: 'maxAdministradores',
    label: 'Máximo de administradores',
    ayuda: 'El sistema siempre debe conservar al menos un administrador activo.',
  },
  {
    key: 'maxSecretarias',
    label: 'Máximo de secretarias activas',
    ayuda: 'Cuántas secretarias pueden tener acceso al mismo tiempo.',
  },
  {
    key: 'maxEntrenadores',
    label: 'Máximo de entrenadores activos',
    ayuda: 'Cuántos entrenadores pueden tener acceso al mismo tiempo.',
  },
  {
    key: 'maxClientesPorEntrenador',
    label: 'Máximo de clientes por entrenador',
    ayuda: 'Clientes activos que puede atender cada entrenador antes de que el sistema deje de asignarle nuevos.',
  },
];

/** Cuenta el uso actual por rol (misma regla que valida el backend). */
function contarUso(usuarios: UsuarioSistema[]) {
  return {
    administradores: usuarios.filter((u) => u.rol === 'ADMINISTRADOR' && u.estado).length,
    secretarias: usuarios.filter((u) => u.rol === 'SECRETARIA' && u.estado).length,
    entrenadores: usuarios.filter((u) => u.rol === 'ENTRENADOR' && u.estado).length,
  };
}

export default function Configuracion() {
  const [cupos, setCupos] = useState<CuposSistema | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([]);
  const [form, setForm] = useState<CuposSistema | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoNumero, string>>>({});
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = async () => {
    setLoading(true);
    setErrorCarga(null);
    try {
      const [cuposData, usuariosData] = await Promise.all([obtenerCupos(), listarUsuarios()]);
      setCupos(cuposData);
      setForm(cuposData);
      setUsuarios(usuariosData);
    } catch (err) {
      setErrorCarga(
        isServerUnreachable(err)
          ? SERVER_UNREACHABLE_MESSAGE
          : getApiErrorMessage(err, 'No se pudieron cargar los cupos')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, []);

  const uso = useMemo(() => contarUso(usuarios), [usuarios]);

  const hayCambios = useMemo(() => {
    if (!cupos || !form) return false;
    return CAMPOS.some(({ key }) => form[key] !== cupos[key]);
  }, [cupos, form]);

  /** Uso actual del cupo para el rol, para mostrarlo junto al campo. */
  const usoPorCampo = (key: CampoNumero): { actual: number; etiqueta: string } | null => {
    switch (key) {
      case 'maxAdministradores':
        return { actual: uso.administradores, etiqueta: 'administradores activos' };
      case 'maxSecretarias':
        return { actual: uso.secretarias, etiqueta: 'secretarias activas' };
      case 'maxEntrenadores':
        return { actual: uso.entrenadores, etiqueta: 'entrenadores activos' };
      default:
        return null;
    }
  };

  const validar = (): boolean => {
    if (!form) return false;
    const nuevos: Partial<Record<CampoNumero, string>> = {};
    CAMPOS.forEach(({ key, label }) => {
      const valor = form[key];
      if (!Number.isInteger(valor) || valor < 1) {
        nuevos[key] = `${label}: debe ser un número entero mayor o igual a 1.`;
      }
    });
    setErrores(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!validar()) {
      toast.error('Revisa los cupos marcados en rojo');
      return;
    }
    setGuardando(true);
    try {
      const actualizado = await actualizarCupos(form);
      setCupos(actualizado);
      setForm(actualizado);
      toast.success('Cupos actualizados. Los cambios aplican de inmediato.');
    } catch (err) {
      toast.error(
        isServerUnreachable(err)
          ? SERVER_UNREACHABLE_MESSAGE
          : getApiErrorMessage(err, 'No se pudieron guardar los cupos')
      );
    } finally {
      setGuardando(false);
    }
  };

  const actualizarCampo = (key: CampoNumero, valor: string) => {
    const numero = Number.parseInt(valor, 10);
    setForm((prev) => (prev ? { ...prev, [key]: Number.isNaN(numero) ? 0 : numero } : prev));
    setErrores((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <Layout
      title="Configuración de cupos"
      description="Define cuántos usuarios de cada rol y cuántos clientes por entrenador admite el gimnasio"
    >
      <PageHeader
        title="Cupos del sistema"
        description="Estos límites se validan en el backend al crear o reactivar usuarios y al asignar clientes a un entrenador."
        actions={
          <Button variant="secondary" onClick={() => void cargar()} loading={loading}>
            <FiRefreshCw aria-hidden="true" /> Recargar
          </Button>
        }
      />

      <HelpTip title="¿Cómo afectan estos cupos?">
        <p>
          Los cupos no desactivan a nadie: si reduces un límite por debajo del uso actual, los
          usuarios que ya existen siguen funcionando, pero no podrás crear ni reactivar más de ese
          rol hasta liberar espacio.
        </p>
        <p>
          El cupo de clientes por entrenador aplica a las nuevas asignaciones automáticas y manuales.
        </p>
      </HelpTip>

      {loading && !form ? (
        <div className="mt-6">
          <LoadingState message="Cargando cupos..." filas={4} />
        </div>
      ) : errorCarga && !form ? (
        <div className="mt-6">
          <ErrorState message={errorCarga} onRetry={() => void cargar()} />
        </div>
      ) : form ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={guardar}
            className="lg:col-span-2 space-y-5 rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
          >
            {CAMPOS.map(({ key, label, ayuda }) => {
              const usoActual = usoPorCampo(key);
              const excede = usoActual ? form[key] < usoActual.actual : false;
              return (
                <div key={key}>
                  <Field
                    label={label}
                    htmlFor={`cupo-${key}`}
                    help={ayuda}
                    required
                    error={errores[key]}
                  >
                    <Input
                      id={`cupo-${key}`}
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={form[key]}
                      onChange={(e) => actualizarCampo(key, e.target.value)}
                      required
                    />
                  </Field>
                  {usoActual && (
                    <p className="mt-1 text-xs text-gray-500">
                      Uso actual: <strong>{usoActual.actual}</strong> {usoActual.etiqueta}
                      {excede && (
                        <span className="ml-2 font-medium text-amber-700">
                          El nuevo cupo queda por debajo del uso actual; no se desactiva a nadie.
                        </span>
                      )}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setForm(cupos);
                  setErrores({});
                }}
                disabled={!hayCambios || guardando}
              >
                Descartar cambios
              </Button>
              <Button type="submit" loading={guardando} disabled={!hayCambios}>
                <FiSave aria-hidden="true" /> Guardar cupos
              </Button>
            </div>
          </form>

          <aside className="space-y-4">
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
              <h3 className="mb-3 text-sm font-semibold text-blue-900">Uso actual</h3>
              <ul className="space-y-3 text-sm text-blue-900">
                <li className="flex items-center justify-between gap-2">
                  <span>Administradores activos</span>
                  <StatusBadge tone={uso.administradores >= form.maxAdministradores ? 'amber' : 'green'}>
                    {uso.administradores} / {form.maxAdministradores}
                  </StatusBadge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Secretarias activas</span>
                  <StatusBadge tone={uso.secretarias >= form.maxSecretarias ? 'amber' : 'green'}>
                    {uso.secretarias} / {form.maxSecretarias}
                  </StatusBadge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Entrenadores activos</span>
                  <StatusBadge tone={uso.entrenadores >= form.maxEntrenadores ? 'amber' : 'green'}>
                    {uso.entrenadores} / {form.maxEntrenadores}
                  </StatusBadge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Clientes por entrenador</span>
                  <StatusBadge tone="blue">máx. {form.maxClientesPorEntrenador}</StatusBadge>
                </li>
              </ul>
            </div>
            <p className="text-xs text-gray-500">
              Los cupos se guardan en la base de datos y se comparten con el backend, así la vista y
              las validaciones siempre coinciden.
            </p>
          </aside>
        </div>
      ) : null}
    </Layout>
  );
}

"use client";

import { Eye, EyeSlash, Plus } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash } from "@/lib/hooks";
import { ROLE_LABEL } from "@/lib/format";
import type { Role } from "@/lib/types";
import { Flash, Loading, Modal } from "@/components/ui";

type Staff = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  active: boolean;
  created_at: string;
  created_by_name: string | null;
  updated_at: string | null;
  updated_by_name: string | null;
  password_changed_at: string | null;
  password_changed_by_name: string | null;
  last_sign_in_at: string | null;
};

const EMPTY_FORM = { full_name: "", email: "", password: "", role: "mesero" as Role };

const DATE = new Intl.DateTimeFormat("es-EC", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** Fecha y hora cortas, p. ej. "6 dic 2026, 11:47". */
function when(iso: string | null): string {
  return iso ? DATE.format(new Date(iso)) : "";
}

export default function AdminUsuarios() {
  const { flash, show } = useFlash();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPw, setShowPw] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pwFor, setPwFor] = useState<Staff | null>(null);
  const [newPw, setNewPw] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_staff");
    if (error) return show(errorText(error), "error");
    setStaff(data as Staff[]);
  }, [show]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    supabase.auth.getUser().then(({ data }) => setMe(data.user?.id ?? null));
  }, [load]);

  function closeCreate() {
    setCreateOpen(false);
    setForm(EMPTY_FORM);
    setShowPw(false);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const { error } = await supabase.rpc("admin_create_staff", {
      p_email: form.email,
      p_password: form.password,
      p_full_name: form.full_name,
      p_role: form.role,
    });
    setCreating(false);
    if (error) return show(errorText(error), "error");
    show(`Usuario ${form.full_name.trim()} creado`);
    closeCreate();
    void load();
  }

  async function update(s: Staff, changes: Partial<Pick<Staff, "role" | "active" | "full_name">>) {
    const next = { ...s, ...changes };
    const { error } = await supabase.rpc("admin_update_staff", {
      p_id: s.id,
      p_full_name: next.full_name,
      p_role: next.role,
      p_active: next.active,
    });
    if (error) show(errorText(error), "error");
    else show("Usuario actualizado");
    void load();
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwFor) return;
    const { error } = await supabase.rpc("admin_set_staff_password", { p_id: pwFor.id, p_password: newPw });
    if (error) return show(errorText(error), "error");
    show(`Contraseña de ${pwFor.full_name} actualizada`);
    setPwFor(null);
    setNewPw("");
    void load();
  }

  if (!staff) return <Loading />;

  return (
    <div className="space-y-6">
      <Flash flash={flash} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-5">Usuarios del personal</h1>
          <p className="body-6 mt-1 text-white/50">
            {staff.length} {staff.length === 1 ? "usuario" : "usuarios"} · cada cambio queda registrado con fecha y quién lo hizo
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} weight="bold" aria-hidden />
          Crear usuario
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1080px] text-sm">
          <thead className="bg-raised text-left text-white/50">
            <tr>
              <th className="px-4 py-3 font-medium">Usuario</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Creado</th>
              <th className="px-4 py-3 font-medium">Último cambio</th>
              <th className="px-4 py-3 font-medium">Contraseña</th>
              <th className="px-4 py-3 font-medium">Último ingreso</th>
              <th className="px-4 py-3">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {staff.map((s) => (
              <tr key={s.id} className={`align-middle ${s.active ? "" : "text-white/50"}`}>
                <td className="px-4 py-3">
                  <div className="font-semibold">
                    {s.full_name} {s.id === me && <span className="text-xs font-normal text-white/50">(tú)</span>}
                  </div>
                  <div className="caption-5 text-white/50">{s.email}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    className="min-h-11 lg:min-h-9 rounded-lg border border-line bg-raised px-2 py-1 text-white"
                    value={s.role}
                    disabled={s.id === me}
                    onChange={(e) => update(s, { role: e.target.value as Role })}
                    aria-label={`Rol de ${s.full_name}`}
                  >
                    {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={s.id === me}
                    onClick={() => update(s, { active: !s.active })}
                    className={`min-h-11 lg:min-h-9 rounded-full px-3 py-1 text-xs font-bold disabled:opacity-60 ${
                      s.active ? "bg-emerald-500/15 text-emerald-200" : "bg-raised text-white/70"
                    }`}
                  >
                    {s.active ? "Activo" : "Desactivado"}
                  </button>
                </td>
                <AuditCell date={s.created_at} by={s.created_by_name ?? "Sistema"} />
                <AuditCell date={s.updated_at} by={s.updated_by_name} empty="Sin cambios" />
                <AuditCell date={s.password_changed_at} by={s.password_changed_by_name} empty="La inicial" />
                <AuditCell date={s.last_sign_in_at} empty="Nunca ha entrado" />
                <td className="px-4 py-3 text-right">
                  <button type="button" className="min-h-11 lg:min-h-9 btn-light whitespace-nowrap px-3 py-1.5 text-xs" onClick={() => setPwFor(s)}>
                    Cambiar contraseña
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={createOpen} onClose={closeCreate} title="Crear usuario">
        <form onSubmit={create} className="space-y-4">
          <label className="block text-sm font-medium">
            Nombre
            <input
              className="input mt-1"
              required
              autoFocus
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </label>
          <label className="block text-sm font-medium">
            Correo
            <input
              className="input mt-1"
              type="email"
              required
              autoComplete="off"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="block text-sm font-medium">
            Contraseña
            <span className="relative mt-1 block">
              <input
                className="input pr-12"
                type={showPw ? "text" : "password"}
                minLength={8}
                required
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-white/50 hover:text-white"
              >
                {showPw ? <EyeSlash size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
              </button>
            </span>
            <span className="caption-5 mt-1 block text-white/50">Mínimo 8 caracteres. Se guarda cifrada; nadie puede verla después.</span>
          </label>
          <label className="block text-sm font-medium">
            Rol
            <select className="input mt-1" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <button className="btn-primary w-full" disabled={creating}>
            {creating ? "Creando…" : "Crear usuario"}
          </button>
        </form>
      </Modal>

      <Modal
        open={!!pwFor}
        onClose={() => {
          setPwFor(null);
          setNewPw("");
        }}
        title={`Nueva contraseña · ${pwFor?.full_name ?? ""}`}
      >
        <form onSubmit={savePassword} className="space-y-3">
          <input
            className="input"
            type="password"
            minLength={8}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            aria-label="Nueva contraseña"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
          />
          <button className="btn-primary w-full" disabled={newPw.length < 8}>
            Guardar contraseña
          </button>
        </form>
      </Modal>
    </div>
  );
}

/** Celda de auditoría: la fecha y, debajo, quién lo hizo. */
function AuditCell({ date, by, empty = "" }: { date: string | null; by?: string | null; empty?: string }) {
  return (
    <td className="px-4 py-3">
      {date ? (
        <>
          <div className="whitespace-nowrap tabular-nums">{when(date)}</div>
          {by && <div className="caption-5 text-white/50">por {by}</div>}
        </>
      ) : (
        <span className="text-white/60">{empty}</span>
      )}
    </td>
  );
}

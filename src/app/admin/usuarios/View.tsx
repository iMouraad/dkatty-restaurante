"use client";

import { useCallback, useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash } from "@/lib/hooks";
import { ROLE_LABEL } from "@/lib/format";
import type { Role } from "@/lib/types";
import { Flash, Loading, Modal } from "@/components/ui";

type Staff = { id: string; email: string; full_name: string; role: Role; active: boolean; created_at: string };

export default function AdminUsuarios() {
  const { flash, show } = useFlash();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "mesero" as Role });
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
    show(`Usuario ${form.full_name} creado`);
    setForm({ full_name: "", email: "", password: "", role: "mesero" });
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

  async function savePassword() {
    if (!pwFor) return;
    const { error } = await supabase.rpc("admin_set_staff_password", { p_id: pwFor.id, p_password: newPw });
    if (error) return show(errorText(error), "error");
    show(`Contraseña de ${pwFor.full_name} actualizada`);
    setPwFor(null);
    setNewPw("");
  }

  if (!staff) return <Loading />;

  return (
    <div className="space-y-6">
      <Flash flash={flash} />
      <h1 className="text-2xl font-black">Usuarios del personal</h1>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-stone-50 text-left text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Correo</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {staff.map((s) => (
              <tr key={s.id} className={s.active ? "" : "text-stone-400"}>
                <td className="px-4 py-3 font-semibold">
                  {s.full_name} {s.id === me && <span className="text-xs font-normal text-stone-500">(tú)</span>}
                </td>
                <td className="px-4 py-3">{s.email}</td>
                <td className="px-4 py-3">
                  <select
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1"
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
                    className={`rounded-full px-3 py-1 text-xs font-bold disabled:opacity-60 ${
                      s.active ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {s.active ? "Activo" : "Desactivado"}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="btn-light px-3 py-1.5 text-xs" onClick={() => setPwFor(s)}>
                    Cambiar contraseña
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={create} className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <h2 className="font-bold sm:col-span-2 lg:col-span-5">Agregar usuario</h2>
        <label className="text-sm font-medium">
          Nombre
          <input className="input mt-1" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Correo
          <input
            className="input mt-1"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label className="text-sm font-medium">
          Contraseña (mín. 8)
          <input
            className="input mt-1"
            type="password"
            minLength={8}
            required
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </label>
        <label className="text-sm font-medium">
          Rol
          <select className="input mt-1" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary" disabled={creating}>
          {creating ? "Creando…" : "Crear usuario"}
        </button>
      </form>

      <Modal open={!!pwFor} onClose={() => setPwFor(null)} title={`Nueva contraseña · ${pwFor?.full_name ?? ""}`}>
        <div className="space-y-3">
          <input
            className="input"
            type="password"
            minLength={8}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
          />
          <button type="button" className="btn-primary w-full" onClick={savePassword} disabled={newPw.length < 8}>
            Guardar contraseña
          </button>
        </div>
      </Modal>
    </div>
  );
}

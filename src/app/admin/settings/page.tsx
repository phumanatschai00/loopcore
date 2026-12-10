"use client";

import React, { useEffect, useState } from "react";
import { Settings, Shield, DatabaseBackup, History, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime } from "@/lib/format";

interface RoleRow {
  id: number;
  code: string;
  name: string;
  name_th: string;
  permissions: string[];
}

interface StaffUserRow {
  id: string;
  email: string;
  full_name: string;
  role_id: number;
  role_code: string;
  role_name: string;
  is_active: boolean;
}

export default function AdminSettingsPage() {
  const { lang, t, user } = useApp();
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [users, setUsers] = useState<StaffUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{
    id: string;
    actor_email: string;
    actor_role: string;
    action: string;
    entity_type: string;
    created_at: string;
  }>>([]);

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPass, setNewPass] = useState("Loop@2026!");
  const [newRoleId, setNewRoleId] = useState(2);

  const loadData = async () => {
    const res = await fetch("/api/admin/settings");
    if (res.ok) {
      const d = await res.json();
      setRoles(d.roles || []);
      setUsers(d.users || []);
      setAuditLogs(d.auditLogs || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setRoles(d.roles || []);
        setUsers(d.users || []);
        setAuditLogs(d.auditLogs || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_staff",
        email: newEmail,
        fullName: newName,
        password: newPass,
        roleId: Number(newRoleId),
      }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Forbidden");
    else {
      toast.success(d.message);
      setNewEmail("");
      setNewName("");
      loadData();
    }
  };

  const updateUserRole = async (userId: string, roleId: number, isActive: boolean) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "user_role", userId, roleId, isActive }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Forbidden");
    else {
      toast.success(d.message);
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#168BFF]" />
            {t("ตั้งค่าระบบ สิทธิ์ผู้ใช้งาน (RBAC) & Backup", "Settings, RBAC Permissions & Backup")}
          </h1>
          <p className="text-xs text-[#8FA8C8]">
            {t("จัดการบทบาท 6 ระดับ ตรวจสอบ Audit Log และสำรองฐานข้อมูล PostgreSQL", "Manage 6-tier Role-Based Access Control, Audit Logs, and Database Backups")}
          </p>
        </div>

        <a
          href="/api/admin/backup"
          className="px-4 py-2.5 rounded-xl bg-[#13C879] text-[#051B11] text-xs font-bold inline-flex items-center gap-2"
        >
          <DatabaseBackup className="w-4 h-4" />
          {t("สำรองข้อมูล JSON Backup", "Download Database Backup")}
        </a>
      </div>

      {/* Role Matrix */}
      <div className="loop-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-white text-sm flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#FF842F]" />
          {t("โครงสร้างสิทธิ์ผู้ใช้งาน (6 Roles)", "RBAC Role Matrix")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl bg-[#07172D] border border-white/10 p-3.5 space-y-1.5">
              <div className="flex justify-between font-bold text-white">
                <span>{r.name}</span>
                <span className="font-mono text-[#168BFF]">{r.code}</span>
              </div>
              <div className="text-[#8FA8C8]">{r.name_th}</div>
              <div className="flex flex-wrap gap-1 pt-1">
                {r.permissions?.slice(0, 6).map((p) => (
                  <span key={p} className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-mono text-[#A5BCDA]">
                    {p}
                  </span>
                ))}
                {(r.permissions?.length ?? 0) > 6 && (
                  <span className="text-[10px] text-[#13C879]">+{r.permissions.length - 6} more</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Users & Role Assignment */}
        <div className="lg:col-span-7 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-white text-sm flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#168BFF]" />
            {t("บัญชีพนักงานและผู้ใช้งานทั้งหมด", "User Accounts & Roles")}
          </h2>

          {user?.roleCode === "super_admin" && (
            <form onSubmit={createStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[#07172D] p-3 rounded-xl border border-white/10 text-xs">
              <input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="staff@loopcore.th" className="px-2.5 py-2 rounded-lg bg-[#071D38] border border-white/15 text-white" />
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="ชื่อ-นามสกุล" className="px-2.5 py-2 rounded-lg bg-[#071D38] border border-white/15 text-white" />
              <select value={newRoleId} onChange={(e) => setNewRoleId(Number(e.target.value))} className="px-2.5 py-2 rounded-lg bg-[#071D38] border border-white/15 text-white">
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <button type="submit" className="px-3 py-2 rounded-lg bg-[#FF842F] text-[#07172D] font-bold cursor-pointer">
                {t("+ เพิ่มพนักงาน", "+ Add Staff")}
              </button>
            </form>
          )}

          <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#07172D] p-3 rounded-xl">
                <div>
                  <div className="font-bold text-white">{u.full_name}</div>
                  <div className="font-mono text-[11px] text-[#8FA8C8]">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    disabled={user?.roleCode !== "super_admin"}
                    value={u.role_id}
                    onChange={(e) => updateUserRole(u.id, Number(e.target.value), u.is_active)}
                    className="px-2 py-1 rounded bg-[#071D38] border border-white/15 text-xs"
                  >
                    {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <button
                    type="button"
                    disabled={user?.roleCode !== "super_admin" || user?.id === u.id}
                    onClick={() => updateUserRole(u.id, u.role_id, !u.is_active)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer disabled:opacity-50 ${u.is_active ? "bg-[#13C879]/20 text-[#13C879]" : "bg-rose-500/20 text-rose-300"}`}
                  >
                    {u.is_active ? "ACTIVE" : "DISABLED"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Audit Logs */}
        <div className="lg:col-span-5 loop-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-white text-sm flex items-center gap-2">
            <History className="w-4 h-4 text-[#13C879]" />
            {t("บันทึกการทำรายการสำคัญ (Audit Log)", "Security Audit Logs")}
          </h2>
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="bg-[#07172D] border border-white/8 p-3 rounded-xl space-y-0.5">
                <div className="flex justify-between font-mono">
                  <span className="font-bold text-[#FF842F]">{log.action}</span>
                  <span className="text-[#8FA8C8]">{log.actor_role}</span>
                </div>
                <div className="text-[#A5BCDA]">{log.actor_email} • {log.entity_type}</div>
                <div className="text-[10px] text-[#6982A5]">{formatDateTime(log.created_at, lang)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

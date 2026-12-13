"use client";

import React, { useEffect, useState } from "react";
import { Settings, Shield, DatabaseBackup, History, UserPlus, CalendarClock, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime } from "@/lib/format";
import {
  checkNextYearHolidaysStatus,
  DEFAULT_SHIP_SCHEDULE_CONFIG,
} from "@/lib/pc-builder-advisor";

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
  const [allowCouponWithInstallment0, setAllowCouponWithInstallment0] = useState(false);
  const [shippingConfigRaw, setShippingConfigRaw] = useState<Record<string, unknown>>({
    standard_fee: 120,
    free_shipping_threshold: 3000,
    express_fee: 250,
    cutoff_time: DEFAULT_SHIP_SCHEDULE_CONFIG.cutoffTimeBkk,
    closed_weekdays: DEFAULT_SHIP_SCHEDULE_CONFIG.closedWeekdays,
    holidays: DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates,
  });
  const [cutoffTimeInput, setCutoffTimeInput] = useState<string>(
    DEFAULT_SHIP_SCHEDULE_CONFIG.cutoffTimeBkk
  );
  const [holidaysText, setHolidaysText] = useState<string>(
    DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates.join("\n")
  );
  const [savingShipping, setSavingShipping] = useState(false);

  const applySettingsPayload = (d: {
    roles?: RoleRow[];
    users?: StaffUserRow[];
    auditLogs?: Array<{
      id: string;
      actor_email: string;
      actor_role: string;
      action: string;
      entity_type: string;
      created_at: string;
    }>;
    settings?: Array<{ key: string; value?: Record<string, unknown> }>;
  }) => {
    setRoles(d.roles || []);
    setUsers(d.users || []);
    setAuditLogs(d.auditLogs || []);
    const policy = (d.settings || []).find((s) => s.key === "checkout_policy");
    if (policy) {
      setAllowCouponWithInstallment0(Boolean(policy.value?.allow_coupon_with_installment_0));
    }
    const ship = (d.settings || []).find((s) => s.key === "shipping_config");
    if (ship?.value) {
      setShippingConfigRaw(ship.value);
      const cutoff =
        typeof ship.value.cutoff_time === "string"
          ? ship.value.cutoff_time
          : DEFAULT_SHIP_SCHEDULE_CONFIG.cutoffTimeBkk;
      const holidays = Array.isArray(ship.value.holidays)
        ? ship.value.holidays.map((x) => String(x))
        : DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates;
      setCutoffTimeInput(cutoff);
      setHolidaysText(holidays.join("\n"));
    }
  };

  const loadData = async () => {
    const res = await fetch("/api/admin/settings");
    if (res.ok) {
      const d = await res.json();
      applySettingsPayload(d);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        applySettingsPayload(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const parsedHolidays = holidaysText
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
  const nextYearHolidayStatus = checkNextYearHolidaysStatus(parsedHolidays);

  const saveShippingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{2}:\d{2}$/.test(cutoffTimeInput.trim())) {
      toast.error(t("กรุณาระบุเวลาตัดรอบรูปแบบ HH:mm เช่น 15:00", "Cutoff time must be HH:mm (e.g. 15:00)"));
      return;
    }
    setSavingShipping(true);
    try {
      const nextValue = {
        ...shippingConfigRaw,
        cutoff_time: cutoffTimeInput.trim(),
        holidays: parsedHolidays,
      };
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "setting",
          key: "shipping_config",
          value: nextValue,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "Forbidden");
      } else {
        setShippingConfigRaw(nextValue);
        toast.success(d.message || t("บันทึกเวลาตัดรอบและวันหยุดร้านแล้ว", "Saved shipping schedule"));
      }
    } finally {
      setSavingShipping(false);
    }
  };

  const toggleCouponInstallmentPolicy = async (nextVal: boolean) => {
    setAllowCouponWithInstallment0(nextVal);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "setting",
        key: "checkout_policy",
        value: { allow_coupon_with_installment_0: nextVal },
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAllowCouponWithInstallment0(!nextVal);
      toast.error(d.error || "Forbidden");
    } else {
      toast.success(d.message || "บันทึกนโยบาย Checkout แล้ว");
    }
  };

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
          <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
            <Settings className="w-6 h-6 text-[var(--grade-b-text)]" />
            {t("ตั้งค่าระบบ สิทธิ์ผู้ใช้งาน (RBAC) & Backup", "Settings, RBAC Permissions & Backup")}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {t("จัดการบทบาท 6 ระดับ ตรวจสอบ Audit Log และสำรองฐานข้อมูล PostgreSQL", "Manage 6-tier Role-Based Access Control, Audit Logs, and Database Backups")}
          </p>
        </div>

        <a
          href="/api/admin/backup"
          className="px-4 py-2.5 rounded-xl bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 text-xs font-bold inline-flex items-center gap-2"
        >
          <DatabaseBackup className="w-4 h-4" />
          {t("สำรองข้อมูล JSON Backup", "Download Database Backup")}
        </a>
      </div>

      {/* Checkout Policy Toggle */}
      <div className="loop-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-bold text-[var(--text)] text-sm">
            {t("นโยบายคูปองและการผ่อนชำระ 0%", "Coupon & 0% Installment Policy")}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              "กำหนดว่าอนุญาตให้ใช้คูปองส่วนลดร่วมกับการผ่อนชำระ 0% (3/6/10 เดือน) ได้หรือไม่",
              "Control whether discount coupons can be combined with 0% installment plans"
            )}
          </p>
        </div>
        <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--text)] cursor-pointer">
          <input
            type="checkbox"
            checked={allowCouponWithInstallment0}
            disabled={user?.roleCode !== "super_admin"}
            onChange={(e) => toggleCouponInstallmentPolicy(e.target.checked)}
            className="h-4 w-4 accent-[var(--primary)] cursor-pointer"
          />
          <span>
            {allowCouponWithInstallment0
              ? t("อนุญาตใช้คูปองร่วมกับผ่อน 0%", "Allow coupon with 0% installment")
              : t("ห้ามใช้คูปองร่วมกับผ่อน 0% (ค่าเริ่มต้น)", "Disallow coupon with 0% installment (Default)")}
          </span>
        </label>
      </div>

      {/* Shipping Schedule & Store Holidays */}
      <form onSubmit={saveShippingConfig} className="loop-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[var(--grade-b-text)]" />
              {t("เวลาตัดรอบและวันหยุดร้าน (Asia/Bangkok)", "Cutoff Time & Store Holidays (Asia/Bangkok)")}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {t(
                "ใช้คำนวณวันจัดส่งโดยประมาณใน PC Builder (ตัดรอบเวลาไทย ไม่นับวันอาทิตย์และวันหยุดที่กำหนด)",
                "Used for PC Builder estimated ship dates (Bangkok time, skipping Sundays and configured holidays)"
              )}
            </p>
          </div>
          {user?.roleCode === "super_admin" && (
            <button
              type="submit"
              disabled={savingShipping}
              className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {savingShipping
                ? t("กำลังบันทึก...", "Saving...")
                : t("บันทึกตารางจัดส่ง", "Save Schedule")}
            </button>
          )}
        </div>

        {nextYearHolidayStatus.isNextYearEmpty && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--grade-c-bg)] border border-[var(--grade-c)]/40 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[var(--grade-c-text)]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {t(
                `ยังไม่มีรายการวันหยุดร้านสำหรับปี ${nextYearHolidayStatus.nextYear} กรุณาเพิ่มวันที่รูปแบบ YYYY-MM-DD`,
                `No store holidays configured for ${nextYearHolidayStatus.nextYear}. Add YYYY-MM-DD dates below.`
              )}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="block font-semibold text-[var(--text)]">
              {t("เวลาตัดรอบ (HH:mm)", "Daily Cutoff (HH:mm)")}
            </label>
            <input
              type="text"
              value={cutoffTimeInput}
              disabled={user?.roleCode !== "super_admin"}
              onChange={(e) => setCutoffTimeInput(e.target.value)}
              placeholder="15:00"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)] disabled:opacity-60"
            />
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <label className="block font-semibold text-[var(--text)]">
              {t("วันหยุดร้าน (YYYY-MM-DD แยกบรรทัดหรือจุลภาค)", "Holiday Dates (YYYY-MM-DD, one per line or comma-separated)")}
            </label>
            <textarea
              rows={3}
              value={holidaysText}
              disabled={user?.roleCode !== "super_admin"}
              onChange={(e) => setHolidaysText(e.target.value)}
              placeholder="2026-12-31"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)] disabled:opacity-60"
            />
          </div>
        </div>
      </form>

      {/* Role Matrix */}
      <div className="loop-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--grade-b-text)]" />
          {t("โครงสร้างสิทธิ์ผู้ใช้งาน (6 Roles)", "RBAC Role Matrix")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1.5">
              <div className="flex justify-between font-bold text-[var(--text)]">
                <span>{r.name}</span>
                <span className="font-mono text-[var(--grade-b-text)]">{r.code}</span>
              </div>
              <div className="text-[var(--text-muted)]">{r.name_th}</div>
              <div className="flex flex-wrap gap-1 pt-1">
                {r.permissions?.slice(0, 6).map((p) => (
                  <span key={p} className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[10px] font-mono text-[var(--text-muted)]">
                    {p}
                  </span>
                ))}
                {(r.permissions?.length ?? 0) > 6 && (
                  <span className="text-[10px] text-[var(--grade-a-text)]">+{r.permissions.length - 6} more</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Users & Role Assignment */}
        <div className="lg:col-span-7 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[var(--grade-b-text)]" />
            {t("บัญชีพนักงานและผู้ใช้งานทั้งหมด", "User Accounts & Roles")}
          </h2>

          {user?.roleCode === "super_admin" && (
            <form onSubmit={createStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[var(--bg)] p-3 rounded-xl border border-[var(--border)] text-xs">
              <input required type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="staff@loopcore.th" className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="ชื่อ-นามสกุล" className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
              <select value={newRoleId} onChange={(e) => setNewRoleId(Number(e.target.value))} className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]">
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer">
                {t("+ เพิ่มพนักงาน", "+ Add Staff")}
              </button>
            </form>
          )}

          <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg)] p-3 rounded-xl">
                <div>
                  <div className="font-bold text-[var(--text)]">{u.full_name}</div>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    disabled={user?.roleCode !== "super_admin"}
                    value={u.role_id}
                    onChange={(e) => updateUserRole(u.id, Number(e.target.value), u.is_active)}
                    className="px-2 py-1 rounded bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] text-xs"
                  >
                    {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <button
                    type="button"
                    disabled={user?.roleCode !== "super_admin" || user?.id === u.id}
                    onClick={() => updateUserRole(u.id, u.role_id, !u.is_active)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer disabled:opacity-50 ${u.is_active ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--danger-bg)] text-[var(--danger-text)]"}`}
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
          <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--grade-a-text)]" />
            {t("บันทึกการทำรายการสำคัญ (Audit Log)", "Security Audit Logs")}
          </h2>
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="bg-[var(--bg)] border border-[var(--border)] p-3 rounded-xl space-y-0.5">
                <div className="flex justify-between font-mono">
                  <span className="font-bold text-[var(--price)]">{log.action}</span>
                  <span className="text-[var(--text-muted)]">{log.actor_role}</span>
                </div>
                <div className="text-[var(--text-muted)]">{log.actor_email} • {log.entity_type}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{formatDateTime(log.created_at, lang)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

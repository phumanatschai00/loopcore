"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isOAuthLoginEnabledClient } from "@/lib/feature-flags";
import {
  User,
  LogOut,
  Package,
  Wrench,
  RefreshCw,
  Cpu,
  Heart,
  MapPin,
  Bell,
  Award,
  Coins,
  Tag,
  ShieldCheck,
  LayoutDashboard,
  KeyRound,
  Trash2,
  CheckCircle2,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ConsentCheckbox } from "@/components/shared/ConsentCheckbox";
import { AlertBox } from "@/components/shared/AlertBox";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import {
  formatDate,
  formatDateTime,
  formatTHB,
  ORDER_STATUS_LABELS,
  REPAIR_STATUS_LABELS,
  TRADE_IN_STATUS_LABELS,
} from "@/lib/format";
import { STAFF_ROLES } from "@/lib/auth-shared";

const DEMO_ACCOUNTS = [
  { email: "member@loopcore.th", label: "Customer (Gold)", role: "customer" },
  { email: "superadmin@loopcore.th", label: "Super Admin", role: "staff" },
  { email: "admin@loopcore.th", label: "Admin", role: "staff" },
  { email: "sales@loopcore.th", label: "Sales", role: "staff" },
  { email: "tech@loopcore.th", label: "Technician", role: "staff" },
  { email: "warehouse@loopcore.th", label: "Warehouse", role: "staff" },
];

interface AccountOverview {
  orders: Array<{
    id: string;
    order_number: string;
    total_amount: number;
    order_status: string;
    payment_status: string;
    carrier?: string;
    tracking_number?: string;
    created_at: string;
    items: Array<{ product_name_snapshot: string; quantity: number; line_total: number; serial_number?: string }>;
  }>;
  repairs: Array<{
    id: string;
    repair_code: string;
    device_description: string;
    status: string;
    quoted_total: number;
    appointment_date: string;
    appointment_slot: string;
    technician_name?: string;
  }>;
  tradeIns: Array<{
    id: string;
    request_number: string;
    status: string;
    offered_cash_price?: number;
    offered_credit_price?: number;
    bonus_percent: number;
    items: Array<{ brand: string; model: string; device_category: string }>;
  }>;
  warranties: Array<{
    id: string;
    warranty_code: string;
    product_name_th: string;
    serial_number?: string;
    warranty_days: number;
    expires_at: string;
    status: string;
  }>;
  pcBuilds: Array<{
    id: string;
    build_name: string;
    total_price: number;
    estimated_wattage: number;
    status: string;
    created_at: string;
  }>;
  coupons: Array<{
    code: string;
    description: string;
    min_order_amount: number;
  }>;
  wishlist: Array<{
    id: string;
    slug: string;
    name_th: string;
    sale_price: number;
    image_url: string;
    stock_qty: number;
  }>;
  addresses: Array<{
    id: string;
    label: string;
    recipient_name: string;
    phone: string;
    address_line: string;
    district: string;
    province: string;
    postal_code: string;
    is_default: boolean;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
    link_url: string;
  }>;
}

export default function AccountPage() {
  const router = useRouter();
  const { lang, t, user, authLoading, refreshAuth } = useApp();

  const [authTab, setAuthTab] = useState<"login" | "otp" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState("");
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [resetToken, setResetToken] = useState("");
  const [demoTokenHint, setDemoTokenHint] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [oauthLoginEnabled, setOauthLoginEnabled] = useState<boolean>(() =>
    isOAuthLoginEnabledClient()
  );

  // LINE link state
  const [lineLinked, setLineLinked] = useState(false);
  const [lineNotifyEnabled, setLineNotifyEnabled] = useState(false);
  const [lineIdMasked, setLineIdMasked] = useState<string | null>(null);

  const [overview, setOverview] = useState<AccountOverview | null>(null);
  const [activeTab, setActiveTab] = useState<
    "orders" | "repairs" | "tradeins" | "builds" | "warranties" | "wishlist" | "addresses" | "notifications" | "profile"
  >("orders");

  // Profile & Address forms
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [newAddrLabel, setNewAddrLabel] = useState("บ้าน");
  const [newAddrRecipient, setNewAddrRecipient] = useState("");
  const [newAddrPhone, setNewAddrPhone] = useState("");
  const [newAddrLine, setNewAddrLine] = useState("");
  const [newAddrDistrict, setNewAddrDistrict] = useState("");
  const [newAddrProvince, setNewAddrProvince] = useState("กรุงเทพมหานคร");
  const [newAddrZip, setNewAddrZip] = useState("");

  const loadOverview = async () => {
    const res = await fetch("/api/account/overview");
    if (res.ok) {
      const d = await res.json();
      setOverview(d);
    }
  };

  useEffect(() => {
    if (user) return;
    let active = true;
    fetch("/api/store-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setOauthLoginEnabled(Boolean(d?.features?.oauthLoginEnabled));
      })
      .catch(() => {
        if (active && process.env.NODE_ENV === "production") {
          setOauthLoginEnabled(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch("/api/account/overview")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active) return;
        setEditName((prev) => prev || user.fullName);
        setEditPhone((prev) => prev || user.phone || "");
        setNewAddrRecipient((prev) => prev || user.fullName);
        setNewAddrPhone((prev) => prev || user.phone || "");
        if (d) setOverview(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const performLogin = async (targetEmail: string, targetPass: string) => {
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPass }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Login failed");
      } else {
        toast.success(t("เข้าสู่ระบบสำเร็จ", "Signed in!"));
        await refreshAuth();
        if (STAFF_ROLES.includes(json.user.roleCode)) {
          router.push("/admin/dashboard");
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, fullName, phone }),
      });
      const json = await res.json();
      if (!res.ok) toast.error(json.error || "Registration failed");
      else {
        toast.success(json.message);
        await refreshAuth();
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    toast.success(json.message);
    if (json.demoResetToken) setDemoTokenHint(json.demoResetToken);
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/forgot-password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword: password }),
    });
    const json = await res.json();
    if (!res.ok) toast.error(json.error || "Reset failed");
    else {
      toast.success(json.message);
      setAuthTab("login");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setOverview(null);
    await refreshAuth();
    toast.success(t("ออกจากระบบแล้ว", "Signed out"));
  };

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: editName, phone: editPhone }),
    });
    if (res.ok) {
      toast.success(t("บันทึกข้อมูลส่วนตัวแล้ว", "Profile updated"));
      refreshAuth();
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: newAddrLabel,
        recipient_name: newAddrRecipient,
        phone: newAddrPhone,
        address_line: newAddrLine,
        district: newAddrDistrict,
        province: newAddrProvince,
        postal_code: newAddrZip,
        is_default: true,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      toast.success(json.message);
      setNewAddrLine("");
      loadOverview();
    } else {
      toast.error(json.error || "Error");
    }
  };

  const deleteAddress = async (addressId: string) => {
    await fetch(`/api/account/profile?addressId=${addressId}`, { method: "DELETE" });
    loadOverview();
  };

  const markNotifsRead = async () => {
    await fetch("/api/account/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_notifications_read" }),
    });
    loadOverview();
    refreshAuth();
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: otpPhone, purpose: "login" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "ส่ง OTP ไม่สำเร็จ");
      } else {
        setOtpRequested(true);
        if (json.devOtp) setDevOtpHint(json.devOtp);
        toast.success(json.message);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: otpPhone, code: otpCode, pdpaAccepted }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "รหัส OTP ไม่ถูกต้อง");
      } else {
        toast.success(json.message);
        await refreshAuth();
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSocialLogin = async (provider: "line" | "google") => {
    if (process.env.NODE_ENV === "production") {
      window.location.href = `/api/auth/oauth/${provider}`;
      return;
    }

    setAuthBusy(true);
    try {
      const res = await fetch(`/api/auth/oauth/${provider}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: provider === "line" ? "สมาชิก LINE LOOPCORE" : "สมาชิก Google LOOPCORE",
          email: provider === "line" ? "line-demo@loopcore.local" : "google-demo@loopcore.local",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "เข้าสู่ระบบไม่สำเร็จ");
      } else {
        toast.success(json.message);
        await refreshAuth();
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const loadLineLinkStatus = async () => {
    const res = await fetch("/api/account/line-link");
    if (res.ok) {
      const d = await res.json();
      setLineLinked(Boolean(d.lineLinked));
      setLineNotifyEnabled(Boolean(d.lineNotifyEnabled));
      setLineIdMasked(d.lineUserIdMasked ?? null);
    }
  };

  useEffect(() => {
    if (user) return;
    let active = true;
    fetch("/api/store-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setOauthLoginEnabled(Boolean(d?.features?.oauthLoginEnabled));
      })
      .catch(() => {
        if (active && process.env.NODE_ENV === "production") {
          setOauthLoginEnabled(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch("/api/account/line-link")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setLineLinked(Boolean(d.lineLinked));
        setLineNotifyEnabled(Boolean(d.lineNotifyEnabled));
        setLineIdMasked(d.lineUserIdMasked ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const toggleLineLink = async (enable: boolean) => {
    const res = await fetch("/api/account/line-link", {
      method: enable ? "POST" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: enable ? JSON.stringify({ lineNotifyEnabled: true }) : undefined,
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      await loadLineLinkStatus();
      await refreshAuth();
    } else {
      toast.error(d.error || "ดำเนินการไม่สำเร็จ");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <StoreNavbar />
        <div className="flex-1 max-w-4xl mx-auto p-12 w-full">
          <div className="loop-glass rounded-3xl h-80 motion-safe:animate-pulse" />
        </div>
        <StoreFooter />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <StoreNavbar />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Auth Form Card */}
          <div className="lg:col-span-7 loop-glass-elevated rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex gap-1.5 bg-[var(--bg)] p-1 rounded-xl border border-[var(--border)]">
              {[
                { id: "login", label: t("อีเมล", "Email") },
                { id: "otp", label: t("เบอร์โทร + OTP", "Phone OTP") },
                { id: "register", label: t("สมัครสมาชิก", "Register") },
                { id: "forgot", label: t("ลืมรหัส", "Reset") },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAuthTab(tab.id as typeof authTab)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    authTab === tab.id ? "bg-[var(--surface-elevated)] text-[var(--text)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {authTab === "login" && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    performLogin(email, password);
                  }}
                  className="space-y-4"
                >
                  <h1 className="text-2xl font-bold text-white">
                    {t("เข้าสู่ระบบ LOOPCORE", "Sign In to LOOPCORE")}
                  </h1>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">อีเมล</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="member@loopcore.th"
                      className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("รหัสผ่าน", "Password")}</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                    />
                  </div>
                  <Button type="submit" disabled={authBusy} className="w-full h-11 cursor-pointer">
                    {authBusy ? "..." : t("เข้าสู่ระบบ", "Sign In")}
                  </Button>
                </form>

                {oauthLoginEnabled && (
                  <div className="border-t border-[var(--border)] pt-4 space-y-2.5">
                    <div className="text-xs text-center text-[var(--text-muted)]">
                      หรือเข้าสู่ระบบด่วนด้วยช่องทางอื่น
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={authBusy}
                        onClick={() => handleSocialLogin("line")}
                        className="h-10 border-[var(--grade-a)]/50 text-[var(--grade-a-text)] cursor-pointer"
                      >
                        เข้าสู่ระบบด้วย LINE
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={authBusy}
                        onClick={() => handleSocialLogin("google")}
                        className="h-10 cursor-pointer"
                      >
                        เข้าสู่ระบบด้วย Google
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {authTab === "otp" && (
              <div className="space-y-4">
                <h1 className="text-2xl font-bold text-white">
                  เข้าสู่ระบบด้วยเบอร์โทร + OTP
                </h1>
                <form onSubmit={handleRequestOtp} className="space-y-3">
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">เบอร์โทรศัพท์มือถือ</label>
                    <div className="flex gap-2 mt-1">
                      <input
                        type="tel"
                        required
                        value={otpPhone}
                        onChange={(e) => setOtpPhone(e.target.value)}
                        placeholder="0895551234"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)]"
                      />
                      <Button type="submit" variant="outline" disabled={authBusy} className="cursor-pointer">
                        ขอ OTP
                      </Button>
                    </div>
                  </div>
                </form>

                {devOtpHint && (
                  <AlertBox variant="info" title="รหัส OTP สำหรับทดสอบระบบ">
                    รหัส OTP ของคุณคือ <span className="font-mono font-bold text-[var(--text)]">{devOtpHint}</span> (มีอายุ 5 นาที)
                  </AlertBox>
                )}

                {otpRequested && (
                  <form onSubmit={handleVerifyOtp} className="space-y-3 border-t border-[var(--border)] pt-3">
                    <div>
                      <label className="text-xs text-[var(--text-muted)]">กรอกรหัส OTP 6 หลัก</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="123456"
                        className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)] tracking-widest"
                      />
                    </div>
                    <ConsentCheckbox
                      id="otp-pdpa"
                      variant="pdpa"
                      checked={pdpaAccepted}
                      onChange={setPdpaAccepted}
                    />
                    <Button type="submit" disabled={authBusy} className="w-full h-11 cursor-pointer">
                      ยืนยันรหัส OTP
                    </Button>
                  </form>
                )}
              </div>
            )}

            {authTab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <h1 className="text-2xl font-bold text-white">
                  {t("สมัครสมาชิก LOOPCORE ฟรี", "Create Member Account")}
                </h1>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("ชื่อ - นามสกุล", "Full Name")}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("เบอร์โทรศัพท์", "Phone")}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)", "Password (min 6 chars)")}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-sm cursor-pointer"
                >
                  {t("สมัครสมาชิกและรับ 100 คะแนน", "Register & Get 100 Points")}
                </button>
              </form>
            )}

            {authTab === "forgot" && (
              <div className="space-y-5">
                <form onSubmit={handleRequestReset} className="space-y-3">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-[var(--grade-b-text)]" />
                    {t("ขอรหัสรีเซ็ตรหัสผ่าน", "Request Password Reset Code")}
                  </h2>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="member@loopcore.th"
                      className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--grade-b)] text-white text-xs font-bold cursor-pointer">
                      {t("ขอรหัส", "Send Code")}
                    </button>
                  </div>
                  {demoTokenHint && (
                    <div className="p-3 rounded-xl bg-[var(--grade-a)]/15 border border-[var(--grade-a)]/40 text-xs text-[var(--grade-a-text)] font-mono">
                      Reset Token: <strong>{demoTokenHint}</strong>
                    </div>
                  )}
                </form>

                <form onSubmit={handleConfirmReset} className="space-y-3 border-t border-white/10 pt-4">
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder={t("รหัสยืนยัน (Token)", "Reset Token")}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-white/15 text-sm font-mono text-white"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("รหัสผ่านใหม่", "New Password")}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white"
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-sm font-bold cursor-pointer">
                    {t("ยืนยันเปลี่ยนรหัสผ่าน", "Update Password")}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* 1-Click RBAC Role Switcher Demo Box */}
          <div className="lg:col-span-5 loop-glass rounded-3xl p-6 space-y-4 border border-[var(--grade-b)]/30">
            <div>
              <span className="text-xs font-mono text-[var(--grade-b-text)] uppercase">บัญชีทดลองใช้งาน (Demo)</span>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {t("ทดสอบระบบทุกบทบาท (RBAC)", "1-Click Role Demo Login")}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {t("รหัสผ่านทดสอบทั้งหมด:", "Demo password:")}{" "}
                <span className="font-mono text-white">Loop@2026!</span>
              </p>
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={authBusy}
                  onClick={() => performLogin(acc.email, "Loop@2026!")}
                  className="w-full p-3 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-elevated)] border border-white/12 flex items-center justify-between text-left transition cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{acc.label}</div>
                    <div className="text-xs font-mono text-[var(--text-muted)]">{acc.email}</div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      acc.role === "staff"
                        ? "bg-[var(--grade-b)]/20 text-[var(--grade-b-text)]"
                        : "bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]"
                    }`}
                  >
                    {acc.role === "staff" ? "ADMIN" : "MEMBER"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </main>
        <StoreFooter />
      </div>
    );
  }

  const isStaff = STAFF_ROLES.includes(user.roleCode);

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Member Header Banner */}
        <section className="loop-glass-elevated rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)]">
              <User className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white">{user.fullName}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)] text-xs font-bold">
                  {user.tier || user.roleName}
                </span>
              </div>
              <div className="text-xs text-[var(--text-muted)] font-mono mt-0.5">
                {user.email} • {user.memberCode || user.roleCode}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-[var(--bg)] border border-white/10">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-[var(--grade-c-text)]" />
                {t("คะแนนสะสม", "Loyalty Points")}
              </div>
              <div className="text-lg font-bold text-white font-mono">{user.points.toLocaleString()}</div>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--grade-a)]/30">
              <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[var(--grade-a-text)]" />
                Trade-in Credit
              </div>
              <div className="text-lg font-bold text-[var(--grade-a-text)] font-mono">{formatTHB(user.tradeInCredit)}</div>
            </div>
            {isStaff && (
              <Link
                href="/admin/dashboard"
                className="px-4 py-3 rounded-xl bg-[var(--grade-b)] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-4 h-4" />
                {t("เข้าสู่ Admin Dashboard", "Open Admin Panel")}
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t("ออกจากระบบ", "Sign Out")}
            </button>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "orders", label: t("คำสั่งซื้อ", "Orders"), icon: Package },
            { id: "repairs", label: t("งานซ่อม/ประกอบ", "Repairs"), icon: Wrench },
            { id: "tradeins", label: "Trade-in", icon: RefreshCw },
            { id: "builds", label: t("สเปกที่จัดไว้", "Saved Builds"), icon: Cpu },
            { id: "warranties", label: t("การรับประกัน", "Warranties"), icon: ShieldCheck },
            { id: "wishlist", label: "Wishlist", icon: Heart },
            { id: "addresses", label: t("ที่อยู่จัดส่ง", "Addresses"), icon: MapPin },
            { id: "notifications", label: t("แจ้งเตือน", "Alerts"), icon: Bell },
            { id: "profile", label: t("ข้อมูลส่วนตัว", "Profile"), icon: User },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`loop-press px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)]"
                    : "bg-[var(--surface-elevated)] text-[var(--text)] border-white/10 hover:border-white/30"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Contents */}
        <div key={activeTab} className="loop-tab-in loop-glass rounded-3xl p-6 space-y-4">
          {activeTab === "orders" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white">{t("ประวัติและติดตามคำสั่งซื้อ", "Order History & Tracking")}</h2>
              {(overview?.orders ?? []).length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">{t("ยังไม่มีคำสั่งซื้อ", "No orders yet")}</p>
              ) : (
                overview?.orders.map((o) => {
                  const st = ORDER_STATUS_LABELS[o.order_status] || ORDER_STATUS_LABELS.pending_payment;
                  return (
                    <div key={o.id} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[var(--text)] font-semibold">{o.order_number}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}>
                            {st[lang]}
                          </span>
                        </div>
                        <div className="font-mono font-bold text-white">{formatTHB(o.total_amount)}</div>
                      </div>
                      <div className="space-y-1 text-xs text-[var(--text-muted)]">
                        {o.items?.map((it, i) => (
                          <div key={i} className="flex justify-between">
                            <span>{it.product_name_snapshot} x{it.quantity}</span>
                            <span className="font-mono">{formatTHB(it.line_total)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs text-[var(--text-muted)]">
                        <span>
                          {o.tracking_number
                            ? `${o.carrier}: ${o.tracking_number}`
                            : formatDateTime(o.created_at, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 text-[var(--grade-b-text)] hover:underline cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          {t("พิมพ์ใบสั่งซื้อ", "Print")}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "repairs" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">{t("ประวัติงานซ่อมและประกอบคอม", "Repairs & Services")}</h2>
                <Link href="/services" className="text-xs font-bold text-[var(--text)] hover:text-[var(--primary)] hover:underline">+ {t("จองบริการใหม่", "Book Service")}</Link>
              </div>
              {(overview?.repairs ?? []).map((r) => (
                <div key={r.id} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs text-[var(--grade-b-text)] font-bold">{r.repair_code}</div>
                    <div className="font-bold text-sm text-white">{r.device_description}</div>
                    <div className="text-xs text-[var(--text-muted)]">{formatDate(r.appointment_date, lang)} • {r.appointment_slot}</div>
                  </div>
                  <div className="text-right">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${REPAIR_STATUS_LABELS[r.status]?.color || ""}`}>
                      {REPAIR_STATUS_LABELS[r.status]?.[lang]}
                    </span>
                    <div className="font-mono font-bold text-sm text-[var(--grade-a-text)] mt-1">{formatTHB(r.quoted_total)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "tradeins" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">{t("ประวัติคำขอ Trade-in", "Trade-in Requests")}</h2>
                <Link href="/trade-in" className="text-xs font-bold text-[var(--text)] hover:text-[var(--primary)] hover:underline">+ {t("ส่งประเมินใหม่", "New Trade-in")}</Link>
              </div>
              {(overview?.tradeIns ?? []).map((ti) => (
                <div key={ti.id} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs text-[var(--text)] font-semibold">{ti.request_number}</div>
                    <div className="font-bold text-sm text-white">
                      {ti.items?.[0]?.brand} {ti.items?.[0]?.model}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${TRADE_IN_STATUS_LABELS[ti.status]?.color || ""}`}>
                      {TRADE_IN_STATUS_LABELS[ti.status]?.[lang]}
                    </span>
                    {ti.offered_credit_price && (
                      <div className="text-xs font-mono text-[var(--grade-a-text)] mt-1">
                        Credit: {formatTHB(ti.offered_credit_price)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "builds" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">{t("ชุดสเปกคอมที่บันทึกไว้", "Saved PC Builds")}</h2>
                <Link href="/pc-builder" className="text-xs font-bold text-[var(--grade-b-text)] hover:underline">+ {t("เปิด PC Builder", "Open PC Builder")}</Link>
              </div>
              {(overview?.pcBuilds ?? []).map((b) => (
                <div key={b.id} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-4 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-white">{b.build_name}</div>
                    <div className="text-xs text-[var(--text-muted)]">{b.estimated_wattage}W • Status: {b.status}</div>
                  </div>
                  <div className="font-mono font-bold text-[var(--price)]">{formatTHB(b.total_price)}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "warranties" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white">{t("ใบรับประกันสินค้า & คูปองส่วนลด", "Active Warranties & Coupons")}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(overview?.warranties ?? []).map((w) => (
                  <div key={w.id} className="rounded-2xl bg-[var(--bg)] border border-[var(--grade-a)]/30 p-4 space-y-1">
                    <div className="font-mono text-xs text-[var(--grade-a-text)] font-bold">{w.warranty_code}</div>
                    <div className="font-bold text-sm text-white">{w.product_name_th}</div>
                    <div className="text-xs text-[var(--text-muted)]">SN: {w.serial_number || "-"} • {t("หมดอายุ", "Expires")}: {formatDate(w.expires_at, lang)}</div>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-[var(--text)]" />
                  {t("คูปองส่วนลดที่ใช้ได้", "Available Coupons")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(overview?.coupons ?? []).map((c) => (
                    <div key={c.code} className="rounded-xl bg-[var(--bg)] border border-white/10 p-3 text-xs">
                      <div className="font-mono text-[var(--text)] font-semibold">{c.code}</div>
                      <div className="text-[var(--text-muted)] mt-1">{c.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "wishlist" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-white">Wishlist</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {(overview?.wishlist ?? []).map((w) => (
                  <Link key={w.id} href={`/product/${w.slug}`} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-3 flex items-center gap-3 hover:border-[var(--border-strong)]">
                    <Image src={w.image_url} alt={w.name_th} width={64} height={64} unoptimized={w.image_url.startsWith("data:") || w.image_url.startsWith("/api/")} className="w-16 h-16 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{w.name_th}</div>
                      <div className="font-mono text-sm text-[var(--price)] font-bold">{formatTHB(w.sale_price)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-white">{t("ที่อยู่จัดส่งที่บันทึกไว้", "Saved Addresses")}</h2>
                {(overview?.addresses ?? []).map((a) => (
                  <div key={a.id} className="rounded-2xl bg-[var(--bg)] border border-white/10 p-4 flex justify-between gap-3">
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-white">{a.label} — {a.recipient_name}</div>
                      <div className="text-[var(--text-muted)]">{a.address_line} {a.district} {a.province} {a.postal_code}</div>
                      <div className="text-[var(--text-muted)]">{a.phone}</div>
                    </div>
                    <button type="button" onClick={() => deleteAddress(a.id)} className="text-rose-300 hover:text-rose-200 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addAddress} className="space-y-3 bg-[var(--bg)] p-5 rounded-2xl border border-white/10">
                <h3 className="font-bold text-sm text-white">{t("เพิ่มที่อยู่จัดส่งใหม่", "Add New Address")}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <input value={newAddrLabel} onChange={(e) => setNewAddrLabel(e.target.value)} placeholder="ป้ายกำกับ (บ้าน/ออฟฟิศ)" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                  <input value={newAddrRecipient} onChange={(e) => setNewAddrRecipient(e.target.value)} required placeholder="ชื่อผู้รับ" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                </div>
                <input value={newAddrPhone} onChange={(e) => setNewAddrPhone(e.target.value)} required placeholder="เบอร์โทร" className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                <input value={newAddrLine} onChange={(e) => setNewAddrLine(e.target.value)} required placeholder="บ้านเลขที่ ถนน ซอย" className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                <div className="grid grid-cols-3 gap-2">
                  <input value={newAddrDistrict} onChange={(e) => setNewAddrDistrict(e.target.value)} required placeholder="เขต/อำเภอ" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                  <input value={newAddrProvince} onChange={(e) => setNewAddrProvince(e.target.value)} required placeholder="จังหวัด" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                  <input value={newAddrZip} onChange={(e) => setNewAddrZip(e.target.value)} required placeholder="รหัสไปรษณีย์" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-white/15 text-xs text-white" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-bold cursor-pointer">
                  {t("บันทึกที่อยู่", "Save Address")}
                </button>
              </form>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-[var(--text)]">
                    แจ้งเตือนสถานะออเดอร์ เคลม และเทิร์นผ่าน LINE Official
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {lineLinked
                      ? `เชื่อมต่อแล้ว (${lineIdMasked || "LINE"}) • ${lineNotifyEnabled ? "เปิดรับแจ้งเตือนอัตโนมัติ" : "ปิดรับแจ้งเตือน"}`
                      : "ยังไม่ได้เชื่อมต่อบัญชี LINE — ผูกบัญชีเพื่อรับแจ้งเตือนทันทีเมื่อสถานะเปลี่ยน"}
                  </div>
                </div>
                {lineLinked ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => toggleLineLink(false)} className="cursor-pointer">
                    ยกเลิกเชื่อมต่อ LINE
                  </Button>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => toggleLineLink(true)} className="border-[var(--grade-a)]/50 text-[var(--grade-a-text)] cursor-pointer">
                    ผูกบัญชี LINE รับแจ้งเตือน
                  </Button>
                )}
              </div>

              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-white">{t("การแจ้งเตือนทั้งหมด", "Notifications")}</h2>
                <button type="button" onClick={markNotifsRead} className="text-xs font-bold text-[var(--grade-a-text)] hover:underline inline-flex items-center gap-1 cursor-pointer">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t("อ่านทั้งหมดแล้ว", "Mark all read")}
                </button>
              </div>
              {(overview?.notifications ?? []).map((n) => (
                <div key={n.id} className={`rounded-xl p-3.5 border ${n.is_read ? "bg-[var(--bg)]/60 border-white/8" : "bg-[var(--grade-b)]/10 border-[var(--grade-b)]/35"}`}>
                  <div className="font-bold text-sm text-white">{n.title}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">{n.message}</div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-1">{formatDateTime(n.created_at, lang)}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "profile" && (
            <form onSubmit={updateProfile} className="max-w-md space-y-4">
              <h2 className="text-lg font-bold text-white">{t("แก้ไขข้อมูลส่วนตัว", "Edit Profile")}</h2>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ชื่อ - นามสกุล", "Full Name")}</label>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("เบอร์โทรศัพท์", "Phone")}</label>
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full mt-1 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-white/15 text-sm text-white" />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-sm font-bold cursor-pointer">
                {t("บันทึกการเปลี่ยนแปลง", "Save Profile")}
              </button>
            </form>
          )}
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}

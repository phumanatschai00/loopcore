"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";
import type { SessionUser } from "@/lib/auth";
import { installStaticDemoFetch } from "@/lib/static-demo-shim";

if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_STATIC_DEMO === "true") {
  installStaticDemoFetch();
}

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  nameTh: string;
  salePrice: number;
  imageUrl: string;
  conditionType: "new" | "used_certified" | "clearance";
  conditionGrade?: "A" | "B" | "C" | "Clearance" | string | null;
  warrantyDays: number;
  requiresConsent?: boolean;
  stockQty: number;
  quantity: number;
}

interface AppContextValue {
  lang: "th" | "en";
  setLang: (lang: "th" | "en") => void;
  toggleLang: () => void;
  t: (th: string, en: string) => string;
  user: SessionUser | null;
  authLoading: boolean;
  unreadNotifications: number;
  wishlistIds: string[];
  refreshAuth: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = "loopcore_cart_v1";
const LANG_STORAGE_KEY = "loopcore_lang_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<"th" | "en">("th");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setUnreadNotifications(data.unreadNotifications ?? 0);
        setWishlistIds(data.wishlistIds ?? []);
      }
    } catch {
      // ignore transient errors
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setUser(data.user ?? null);
        setUnreadNotifications(data.unreadNotifications ?? 0);
        setWishlistIds(data.wishlistIds ?? []);
      })
      .catch(() => {
        // ignore transient errors
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const savedCart = localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) setCart(JSON.parse(savedCart));
        const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
        if (savedLang === "en" || savedLang === "th") setLangState(savedLang);
      } catch {
        // ignore storage errors
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistCart = (next: CartItem[]) => {
    setCart(next);
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const setLang = (next: "th" | "en") => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === "th" ? "en" : "th");

  const t = useCallback(
    (th: string, en: string) => (lang === "th" ? th : en),
    [lang]
  );

  const addToCart = useCallback(
    (item: Omit<CartItem, "quantity">, qty = 1) => {
      if (item.stockQty <= 0) {
        toast.error(t("สินค้านี้หมดชั่วคราว", "This item is out of stock"));
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.productId === item.productId);
        let next: CartItem[];
        if (idx >= 0) {
          const newQty = Math.min(item.stockQty, prev[idx].quantity + qty);
          next = prev.map((c, i) =>
            i === idx ? { ...c, quantity: newQty } : c
          );
        } else {
          next = [...prev, { ...item, quantity: Math.min(item.stockQty, qty) }];
        }
        try {
          localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      toast.success(
        t(`เพิ่ม "${item.nameTh}" ลงตะกร้าแล้ว`, `Added "${item.name}" to cart`)
      );
    },
    [t]
  );

  const updateCartQty = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      const next =
        qty <= 0
          ? prev.filter((c) => c.productId !== productId)
          : prev.map((c) =>
              c.productId === productId
                ? { ...c, quantity: Math.min(c.stockQty, qty) }
                : c
            );
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => {
      const next = prev.filter((c) => c.productId !== productId);
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => persistCart([]), []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        toast.info(t("กรุณาเข้าสู่ระบบเพื่อบันทึก Wishlist", "Please sign in to save to Wishlist"));
        return;
      }
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((prev) =>
          data.wishlisted
            ? [...new Set([...prev, productId])]
            : prev.filter((id) => id !== productId)
        );
        toast.success(
          data.wishlisted
            ? t("บันทึกใน Wishlist แล้ว", "Saved to Wishlist")
            : t("นำออกจาก Wishlist แล้ว", "Removed from Wishlist")
        );
      }
    },
    [user, t]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 3) {
          toast.info(t("เปรียบเทียบได้สูงสุด 3 รายการ", "Compare up to 3 products"));
          return prev;
        }
        toast.success(t("เพิ่มเข้ารายการเปรียบเทียบแล้ว", "Added to comparison"));
        return [...prev, productId];
      });
    },
    [t]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + item.salePrice * item.quantity,
    0
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        user,
        authLoading,
        unreadNotifications,
        wishlistIds,
        refreshAuth,
        toggleWishlist,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        compareIds,
        toggleCompare,
        clearCompare,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

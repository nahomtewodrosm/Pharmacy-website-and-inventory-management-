"use client";
import { T, useLanguage } from "@/components/language";


import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Clock3,
  Heart,
  Leaf,
  Menu,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { formatPrice, type Product } from "@/lib/product";
import { ContactForm } from "@/components/contact-form";
import type { Discount } from "@/lib/discount";

const categories = [
  "All products",
  "Vitamins & supplements",
  "Pain relief",
  "Skin & personal care",
  "First aid",
  "Prescription medicines",
  "Other",
];

function ProductArt({ type }: { type: string }) {
  const { t } = useLanguage();
  if (/^(https?:\/\/|data:image\/)/i.test(type)) {
    return (
      <div className="product-art custom-art">
        <img src={type} alt="" />
      </div>
    );
  }
  return (
    <div className={`product-art art-${type}`} aria-hidden="true">
      <div className="art-glow" />
      {type === "firstaid" ? (
        <div className="first-aid-box">
          <span>+</span>
          <small>
            <T>{"FIRST AID"}</T><br />
            <T>{"ESSENTIALS"}</T></small>
        </div>
      ) : type === "skin" || type === "oral" ? (
        <div className="tube">
          <div className="tube-brand">
            <T>{"CARE"}</T><span>✳</span>
          </div>
          <div className="tube-label">
            {t(type === "skin" ? "daily mineral\nsunscreen" : "gentle oral\ncare")}
          </div>
          <div className="tube-detail"><T>{"EVERYDAY CARE"}</T></div>
        </div>
      ) : (
        <div className="bottle">
          <div className="bottle-cap" />
          <div className="bottle-label">
            <b>
              <T>{"CARE"}</T><span>✳</span>
            </b>
            <small>
              {t(type === "vitamin"
                ? "VITAMIN C"
                : type === "pain"
                  ? "PAIN RELIEF"
                  : "ZINC")}
            </small>
            <i>
              <T>{"everyday"}</T><br />
              <T>{"wellness"}</T></i>
            <em><T>{"30 TABLETS"}</T></em>
          </div>
        </div>
      )}
    </div>
  );
}

function status(product: Product) {
  if (product.stock <= 0) return { label: "Out of stock", className: "out" };
  if (product.stock <= product.lowStockThreshold)
    return { label: "Low stock", className: "low" };
  return { label: "In stock", className: "in" };
}

function ProductPrice({ product, discount }: { product: Product; discount: Discount | null }) {
  return <span className="discount-price">
    {discount && product.originalPriceCents !== undefined && <del>{formatPrice(product.originalPriceCents)}</del>}
    <strong>{formatPrice(product.priceCents)}</strong>
    {discount && product.originalPriceCents !== undefined && <small><T>{"Save"}</T>{" "}{formatPrice(product.originalPriceCents - product.priceCents)} <T>{"· Limited time only"}</T></small>}
  </span>;
}

export function Storefront({
  initialProducts,
  demo,
  accounts,
  initialDiscount,
}: {
  initialProducts: Product[];
  demo: boolean;
  accounts: { cbe: string; telebirr: string };
  initialDiscount: Discount | null;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const [products, setProducts] = useState(initialProducts);
  const [discount, setDiscount] = useState(initialDiscount);
  const [checkoutPrices, setCheckoutPrices] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [category, setCategory] = useState("All products");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderPending, setOrderPending] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">(
    "pickup",
  );
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [selected, setSelected] = useState<Product | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const name = "Pharmacy";

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".hero-animate", {
          y: 22,
          opacity: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "power2.out",
        });
        gsap.from(".hero-visual", {
          opacity: 0,
          scale: 0.97,
          duration: 1.1,
          ease: "power2.out",
        });
        gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
          gsap.from(el, {
            y: 25,
            opacity: 0,
            duration: 0.7,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 92%", once: true },
          });
        });
      });
      return () => mm.revert();
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!cartOpen && !selected && !checkout && !orderComplete) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = dialog.current;
    node?.focus();
    if (
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      node
    ) {
      gsap.fromTo(
        node,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.25, ease: "power2.out" },
      );
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCartOpen(false);
        setSelected(null);
        setCheckout(false);
        setOrderComplete(false);
      }
      if (event.key === "Tab" && node) {
        const focusable = Array.from(
          node.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (!focusable.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (
          event.shiftKey &&
          (document.activeElement === first || document.activeElement === node)
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [cartOpen, selected, checkout, orderComplete]);

  useEffect(() => {
    if (demo) return;
    const refresh = async () => {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        if (!response.ok) throw new Error("Catalog refresh failed");
        const result = await response.json();
        setProducts(result.products);
        setDiscount(result.discount);
        setSelected((current) => current ? result.products.find((product: Product) => product.id === current.id) ?? null : null);
        setCatalogError(false);
      } catch {
        setCatalogError(true);
      }
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [demo]);

  useEffect(() => {
    if (!discount) return;
    let timer: number;
    const schedule = () => {
      const remaining = Date.parse(discount.endsAt) - Date.now();
      if (remaining <= 0) {
        setDiscount(null);
        setProducts((current) => current.map((product) => ({ ...product, priceCents: product.originalPriceCents ?? product.priceCents })));
        setSelected((current) => current ? { ...current, priceCents: current.originalPriceCents ?? current.priceCents } : null);
      } else {
        timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
      }
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [discount]);

  const add = (product: Product) => {
    setCart((current) => ({
      ...current,
      [product.id]: Math.min((current[product.id] || 0) + 1, product.stock),
    }));
  };
  const updateQuantity = (product: Product, change: number) => {
    setCart((current) => {
      const quantity = Math.min(
        product.stock,
        Math.max(0, (current[product.id] || 0) + change),
      );
      const next = { ...current };
      if (quantity) next[product.id] = quantity;
      else delete next[product.id];
      return next;
    });
  };
  const shown = products.filter(
    (p) =>
      (category === "All products" || p.category === category) &&
      `${p.name} ${p.category} ${p.description}`
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const cartItems = products.filter((p) => cart[p.id]);
  const priceSignature = cartItems.map((p) => `${p.id}:${p.priceCents}`).sort().join("|");
  const checkoutPriceChanged = checkout && checkoutPrices !== priceSignature;
  const count = Object.values(cart).reduce((sum, n) => sum + n, 0);
  const total = cartItems.reduce(
    (sum, p) => sum + p.priceCents * cart[p.id],
    0,
  );
  const originalTotal = cartItems.reduce((sum, p) => sum + (p.originalPriceCents ?? p.priceCents) * cart[p.id], 0);
  const deliveryFee =
    fulfillment === "delivery"
      ? cartItems.reduce(
          (sum, p) => sum + (p.deliveryFeeCents || 0) * cart[p.id],
          0,
        )
      : 0;
  const scrollToShop = () =>
    document.getElementById("shop")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (demo) {
      setOrderError(
        "Online checkout is unavailable in demo mode. Connect MongoDB to submit real orders.",
      );
      return;
    }
    setOrderPending(true);
    setOrderError("");
    try {
      if (cartItems.length !== Object.keys(cart).length)
        throw new Error(
          "Some items are no longer available. Refresh your bag before ordering.",
        );
      if ((!proof && total + deliveryFee > 0) || (proof && proof.size > 2_000_000))
        throw new Error(
          "Please upload a PNG or JPEG screenshot of at most 2 MB.",
        );
      const form = new FormData();
      if (proof) form.set("proof", proof);
      form.set(
        "order",
        JSON.stringify({
          requestId,
          customerName,
          phone: phoneNumber,
          fulfillment,
          address,
          notes,
          policyAccepted,
          expectedTotalCents: total + deliveryFee,
          items: cartItems.map((product) => ({
            productId: product.id,
            quantity: cart[product.id],
          })),
        }),
      );
      const response = await fetch("/api/orders", {
        method: "POST",
        body: form,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Could not submit the order.");
      setCart({});
      router.push(`/thank-you?code=${encodeURIComponent(result.trackingCode)}`);
    } catch (error) {
      setOrderError(
        error instanceof Error ? error.message : "Could not submit the order.",
      );
    } finally {
      setOrderPending(false);
    }
  };

  return (
    <div ref={root} className="site-shell">
      <div className="announcement">
        {discount ? <>{discount.percent}<T>{"% off all products · Limited time only · Don't miss out!"}</T></> : <><T>{"A little more care, every day"}</T><span>✦</span> <T>{"Your neighborhood pharmacy, online"}</T></>}
      </div>
      <header className="header container">
        <a href="#" className="brand" aria-label={t("Pharmacy home")}>
          <span>
            {t(name)}
            <small><T>{"CARE, CLOSE TO HOME"}</T></small>
          </span>
        </a>
        <nav
          className={`nav ${menuOpen ? "nav-open" : ""}`}
          aria-label={t("Main navigation")}
        >
          <a href="#shop" onClick={() => setMenuOpen(false)}>
            <T>{"Shop all"}</T></a>
          <a href="#categories" onClick={() => setMenuOpen(false)}>
            <T>{"Categories"}</T></a>
          <a href="#about" onClick={() => setMenuOpen(false)}>
            <T>{"Our promise"}</T></a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>
            <T>{"Contact"}</T></a>
          <a href="/track"><T>{"Track order"}</T></a>
          <a className="mobile-admin-link" href="/admin">
            <T>{"Admin login"}</T></a>
        </nav>
        <div className="header-actions">
          <a className="admin-link" href="/admin">
            <T>{"Admin"}</T></a>
          <button
            className="cart-button"
            onClick={() => setCartOpen(true)}
            aria-label={`${t("Open bag")}, ${count} ${t("items")}`}
          >
            <ShoppingBag size={17} /> <span><T>{"My bag"}</T></span>
            <b>{count}</b>
          </button>
          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={t(menuOpen ? "Close menu" : "Open menu")}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main>
        {demo && (
          <div className="demo-banner">
            <T>{"DEMO PREVIEW"}</T><span>·</span> <T>{"Sample products and prices. Ordering is not yet available."}</T></div>
        )}
        <section className="hero container">
          <div className="hero-copy">
            <div className="eyebrow hero-animate"><T>{"GOOD HEALTH STARTS HERE"}</T></div>
            <h1 className="hero-animate">
              <T>{"A little care"}</T><br />
              <T>{"goes a"}</T>{" "}<em><T>{"long way."}</T></em>
            </h1>
            <p className="hero-description hero-animate">
              <T>{"For the everyday moments and everything in between. Find the care you need, from a pharmacy that puts you first."}</T></p>
            <div className="hero-ctas hero-animate">
              <button className="primary-btn" onClick={scrollToShop}>
                <T>{"Explore the shop"}</T><ArrowRight size={17} />
              </button>
              <a href="/track" className="text-link">
                <T>{"Track your order"}</T><ArrowRight size={15} />
              </a>
            </div>
            <div className="hero-proof hero-animate">
              <div className="proof-divider" />
              <div className="proof-icon">
                <ShieldCheck size={18} />
                <small><T>{"Care you can trust"}</T></small>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <div
              className="hero-image"
              role="img"
              aria-label={t("A pharmacist caring for her community")}
            />
            <div className="hero-image-shade" />

            <div className="visual-caption">
              <span><T>{"BETTER DAYS BEGIN WITH CARE"}</T></span>
            </div>
            <div className="orb orb-one" />
            <div className="orb orb-two" />
          </div>
        </section>

        <section className="benefit-strip">
          <div className="container benefits">
            <div>
              <span className="benefit-icon">
                <ShieldCheck />
              </span>
              <p>
                <strong><T>{"Care you can trust"}</T></strong>
                <small><T>{"Thoughtfully selected essentials"}</T></small>
              </p>
            </div>
            <div>
              <span className="benefit-icon">
                <Truck />
              </span>
              <p>
                <strong><T>{"Close to home"}</T></strong>
                <small><T>{"Your neighborhood pharmacy"}</T></small>
              </p>
            </div>
            <div>
              <span className="benefit-icon">
                <Heart />
              </span>
              <p>
                <strong><T>{"Here for your health"}</T></strong>
                <small><T>{"A little care goes a long way"}</T></small>
              </p>
            </div>
            <div>
              <span className="benefit-icon">
                <Clock3 />
              </span>
              <p>
                <strong><T>{"Everyday convenience"}</T></strong>
                <small><T>{"Browse at your own pace"}</T></small>
              </p>
            </div>
          </div>
        </section>

        <section className="shop-section container" id="shop">
          <div className="section-heading reveal">
            <div>
              <span className="eyebrow-dot" /> <T>{"THE GOOD STUFF"}</T><h2>
                <T>{"Care for your"}</T>{" "}<em><T>{"everyday."}</T></em>
              </h2>
              <p><T>{"Considered essentials for feeling a little more like you."}</T></p>
            </div>
            <div className="browse-note"><T>{"A LITTLE SOMETHING FOR EVERY DAY"}</T></div>
          </div>
          <div className="shop-controls" id="categories">
            <div
              className="category-list"
              aria-label={t("Filter products by category")}
            >
              {categories.map((c) => (
                <button
                  key={c}
                  className={category === c ? "active" : ""}
                  onClick={() => setCategory(c)}
                >
                  {t(c)}
                </button>
              ))}
            </div>
            <label className="search-box">
              <Search size={16} />
              <span className="sr-only"><T>{"Search products"}</T></span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search products...")}
              />
            </label>
          </div>
          {catalogError && (
            <p className="notice" role="status">
              <T>{"Stock could not be refreshed. Please reload the page to try again."}</T></p>
          )}
          <div className="product-grid">
            {shown.map((product) => {
              const availability = status(product);
              return (
                <article className="product-card" key={product.id}>
                  <button
                    className="product-image-button"
                    onClick={() => setSelected(product)}
                    aria-label={`${t("View")} ${product.name}`}
                  >
                    <ProductArt type={product.image} />
                    <span className="product-badge">
                      {product.tag === "LOW STOCK"
                        ? t(availability.label)
                        : product.tag ? t(product.tag) : t(product.category)}
                    </span>
                    <span className="product-arrow">
                      <ArrowRight size={17} />
                    </span>
                  </button>
                  <div className="product-info">
                    <div className="product-category">{t(product.category)}</div>
                    <button
                      className="product-name"
                      onClick={() => setSelected(product)}
                    >
                      {product.name}
                    </button>
                    <p>{product.description}</p>
                    <div className={`stock ${availability.className}`}>
                      <span />
                      {t(availability.label)}
                    </div>
                    <div className="product-footer">
                      <ProductPrice product={product} discount={discount} />
                      <button
                        className="add-btn"
                        disabled={product.stock <= 0}
                        onClick={() => add(product)}
                        aria-label={`${t("Add to bag")}: ${product.name}`}
                      >
                        <Plus size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {shown.length === 0 && (
            <div className="empty-search">
              <Search size={24} />
              <p><T>{"No products found. Try another search or category."}</T></p>
              <button
                onClick={() => {
                  setQuery("");
                  setCategory("All products");
                }}
              >
                <T>{"Clear filters"}</T></button>
            </div>
          )}
          <div className="shop-bottom">
            <span>
              <T>{"Showing"}</T>{" "}{shown.length} <T>{"of"}</T>{" "}{products.length} <T>{"products"}</T></span>
            <button
              onClick={() => {
                setQuery("");
                setCategory("All products");
              }}
            >
              <T>{"View all essentials"}</T><ArrowRight size={15} />
            </button>
          </div>
        </section>

        <section className="promise-section" id="about">
          <div className="container promise-inner reveal">
            <div className="promise-art">
              <div className="promise-art-inner">
                <span>✳</span>
                <p>
                  <T>{"A LITTLE"}</T><br />
                  <em><T>{"better,"}</T></em>
                  <br />
                  <T>{"EVERY DAY."}</T></p>
                <small><T>{"GOOD CARE. GOOD DAYS."}</T></small>
              </div>
            </div>
            <div className="promise-copy">
              <span className="eyebrow-dot" /> <T>{"A PHARMACY THAT GETS IT"}</T><h2>
                <T>{"Good care feels"}</T><br />
                <em><T>{"like home."}</T></em>
              </h2>
              <p>
                <T>{"Health is personal. That's why we believe finding the right care should feel simple, supportive, and a little more human."}</T></p>
              <div className="promise-points">
                <span>
                  <Check size={15} /> <T>{"Everyday essentials, thoughtfully selected"}</T></span>
                <span>
                  <Check size={15} /> <T>{"A local team that cares"}</T></span>
                <span>
                  <Check size={15} /> <T>{"Here for the moments that matter"}</T></span>
              </div>
            </div>
          </div>
        </section>
        <section className="contact-section container reveal" id="contact">
          <div>
            <span className="eyebrow-dot" /> <T>{"WE'RE HERE FOR YOU"}</T><h2>
              <T>{"Questions? Let's"}</T>{" "}<em><T>{"talk."}</T></em>
            </h2>
            <p><T>{"Our pharmacy is just a conversation away."}</T></p>
          </div>
          <ContactForm demo={demo} />
        </section>
      </main>
      <footer>
        <div className="container footer-inner">
          <a href="#" className="brand">
            <span>
              {t(name)}
              <small><T>{"CARE, CLOSE TO HOME"}</T></small>
            </span>
          </a>
          <p><T>{"A little more care, every day."}</T></p>
          <div>
            <a href="#shop"><T>{"Shop"}</T></a>
            <a href="#about"><T>{"Our promise"}</T></a>
            <a href="#contact"><T>{"Contact"}</T></a>
            <a href="/privacy"><T>{"Privacy & terms"}</T></a>
          </div>
          <small>
            © {new Date().getFullYear()} {t(name)}<T>{". Made with care."}</T></small>
        </div>
      </footer>

      {(cartOpen || selected || checkout || orderComplete) && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setCartOpen(false);
              setSelected(null);
              setCheckout(false);
              setOrderComplete(false);
            }
          }}
        >
          <div
            ref={dialog}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            tabIndex={-1}
          >
            <button
              className="close-modal"
              onClick={() => {
                setCartOpen(false);
                setSelected(null);
                setCheckout(false);
                setOrderComplete(false);
              }}
              aria-label={t("Close")}
            >
              <X size={20} />
            </button>
            {selected ? (
              <>
                <div className="modal-art">
                  <ProductArt type={selected.image} />
                </div>
                <div className="eyebrow">
                  <span className="eyebrow-dot" />{" "}
                  {t(selected.category)}
                </div>
                <h2 id="modal-title">{selected.name}</h2>
                <p className="modal-desc">{selected.description}</p>
                <div className={`stock ${status(selected).className}`}>
                  <span />
                  {t(status(selected).label)}
                </div>
                {selected.prescriptionRequired && (
                  <p className="notice">
                    <T>{"Prescription required. Please speak to the pharmacy."}</T></p>
                )}
                <div className="modal-price">
                  <ProductPrice product={selected} discount={discount} />
                </div>
                <button
                  className="primary-btn full"
                  disabled={selected.stock <= 0}
                  onClick={() => {
                    add(selected);
                    setSelected(null);
                    setCartOpen(true);
                  }}
                >
                  <T>{"Add to bag"}</T><ArrowRight size={17} />
                </button>
              </>
            ) : checkout ? (
              <>
                <div className="eyebrow">
                  <span className="eyebrow-dot" /> <T>{"SECURE YOUR ESSENTIALS"}</T></div>
                <h2 id="modal-title"><T>{"Place your order"}</T></h2>
                <p className="modal-desc">
                  {t(total + deliveryFee > 0 ? "Pay using the displayed account details and upload your payment screenshot." : "No payment is required for this order.")} <T>{"Stock is not reserved until approval."}</T></p>
                <div className="payment-details">
                  <strong><T>{"Payment accounts"}</T></strong>
                  {(["cbe", "telebirr"] as const).map((key) => (
                    <div key={key}>
                      <span>
                        {key === "cbe" ? "CBE" : "Telebirr"}:{" "}
                        {accounts[key] || t("Not configured")}
                      </span>
                      {accounts[key] && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                accounts[key],
                              );
                              setCopyMessage("Copied.");
                            } catch {
                              setCopyMessage(
                                "Could not copy. Please select the details manually.",
                              );
                            }
                          }}
                        >
                          <T>{"Copy"}</T></button>
                      )}
                    </div>
                  ))}
                  {copyMessage && <p role="status">{t(copyMessage)}</p>}
                </div>
                <form className="checkout-form" onSubmit={submitOrder}>
                  <div className="checkout-summary"><strong><T>{"Your items"}</T></strong>{cartItems.map((item) => <div key={item.id}><span>{item.name} × {cart[item.id]}</span><ProductPrice product={item} discount={discount} /></div>)}</div>
                  <label htmlFor="customer-name"><T>{"Name"}</T></label>
                  <input
                    id="customer-name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                    maxLength={100}
                  />
                  <label htmlFor="customer-phone"><T>{"Phone"}</T></label>
                  <input
                    id="customer-phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                    maxLength={40}
                  />
                  <label htmlFor="fulfillment"><T>{"Fulfillment"}</T></label>
                  <select
                    id="fulfillment"
                    value={fulfillment}
                    onChange={(e) =>
                      setFulfillment(e.target.value as "pickup" | "delivery")
                    }
                  >
                    <option value="pickup"><T>{"Pickup at pharmacy"}</T></option>
                    <option value="delivery"><T>{"Delivery"}</T></option>
                  </select>
                  {fulfillment === "delivery" && (
                    <>
                      <label htmlFor="address"><T>{"Delivery address"}</T></label>
                      <textarea
                        id="address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        required
                        maxLength={300}
                      />
                    </>
                  )}
                  <label htmlFor="notes">
                    <T>{"Notes"}</T>{" "}<span><T>{"(optional)"}</T></span>
                  </label>
                  <textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={500}
                  />
                  <label htmlFor="proof">
                    <T>{"Payment screenshot (PNG or JPEG, max 2 MB)"}</T>{total + deliveryFee === 0 ? ` · ${t("optional for free orders")}` : ""}
                  </label>
                  <input
                    id="proof"
                    type="file"
                    accept="image/png,image/jpeg"
                    required={total + deliveryFee > 0}
                    onChange={(e) => setProof(e.target.files?.[0] || null)}
                  />
                  <label className="agreement"><input type="checkbox" required checked={policyAccepted} onChange={(e) => setPolicyAccepted(e.target.checked)} /> <span><T>{"I agree to the"}</T>{" "}<a href="/privacy" target="_blank" rel="noreferrer"><T>{"privacy notice and terms"}</T></a>.</span></label>
                  {discount && <div className="cart-total"><span><T>{"Product savings · Limited time only"}</T></span><strong>{formatPrice(originalTotal - total)}</strong></div>}
                  <div className="cart-total">
                    <span><T>{"Delivery fee"}</T></span>
                    <strong>{formatPrice(deliveryFee)}</strong>
                  </div>
                  <div className="cart-total">
                    <span><T>{"Total"}</T></span>
                    <span className="discount-price">{discount && <del>{formatPrice(originalTotal + deliveryFee)}</del>}<strong>{formatPrice(total + deliveryFee)}</strong></span>
                  </div>
                  {orderError && (
                    <p className="form-message" role="alert">
                      {t(orderError)}
                    </p>
                  )}
                  {checkoutPriceChanged && <div className="notice" role="alert"><T>{"Product prices changed. Review the total and payment before continuing."}</T><button type="button" className="outline-btn" onClick={() => setCheckoutPrices(priceSignature)}><T>{"Accept updated prices"}</T></button></div>}
                  <button
                    className="primary-btn full"
                    disabled={orderPending || demo || checkoutPriceChanged}
                    aria-busy={orderPending}
                  >
                    {t(demo
                      ? "Connect database to order"
                      : orderPending
                        ? "Submitting order..."
                        : "Submit order")}{" "}
                    <ArrowRight size={17} />
                  </button>
                </form>
              </>
            ) : orderComplete ? (
              <>
                <div className="eyebrow">
                  <span className="eyebrow-dot" /> <T>{"ORDER RECEIVED"}</T></div>
                <h2 id="modal-title"><T>{"Thank you."}</T></h2>
                <p className="modal-desc">
                  <T>{"Your order request has been submitted for review."}</T></p>
                <button
                  className="primary-btn full"
                  onClick={() => {
                    setCartOpen(false);
                    setOrderComplete(false);
                    setCheckout(false);
                    setRequestId(crypto.randomUUID());
                  }}
                >
                  <T>{"Done"}</T><ArrowRight size={17} />
                </button>
              </>
            ) : (
              <>
                <div className="eyebrow">
                  <span className="eyebrow-dot" /> <T>{"YOUR EVERYDAY ESSENTIALS"}</T></div>
                <h2 id="modal-title">
                  <T>{"Your bag"}</T><span className="bag-count">{count}</span>
                </h2>
                {cartItems.length === 0 ? (
                  <div className="empty-bag">
                    <ShoppingBag size={30} />
                    <p><T>{"Your bag is waiting for a little care."}</T></p>
                    <button
                      onClick={() => {
                        setCartOpen(false);
                        scrollToShop();
                      }}
                    >
                      <T>{"Continue shopping"}</T><ArrowRight size={15} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="cart-items">
                      {cartItems.map((p) => (
                        <div className="cart-row" key={p.id}>
                          <div className="cart-art">
                            <ProductArt type={p.image} />
                          </div>
                          <div className="cart-row-info">
                            <strong>{p.name}</strong>
                            <ProductPrice product={p} discount={discount} />
                            <div className="quantity">
                              <button
                                aria-label={`${t("Remove one")}: ${p.name}`}
                                onClick={() => updateQuantity(p, -1)}
                              >
                                <Minus size={13} />
                              </button>
                              <span>{cart[p.id]}</span>
                              <button
                                aria-label={`${t("Add one")}: ${p.name}`}
                                disabled={cart[p.id] >= p.stock}
                                onClick={() => updateQuantity(p, 1)}
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </div>
                          <strong>
                            {formatPrice(p.priceCents * cart[p.id])}
                          </strong>
                        </div>
                      ))}
                    </div>
                    <div className="cart-total">
                      <span><T>{"Subtotal"}</T></span>
                      <span className="discount-price">{discount && <del>{formatPrice(originalTotal)}</del>}<strong>{formatPrice(total)}</strong></span>
                    </div>
                    {discount && <div className="cart-total"><span><T>{"Product savings · Limited time only"}</T></span><strong>{formatPrice(originalTotal - total)}</strong></div>}
                    <div className="payment-details">
                      <strong><T>{"Payment accounts"}</T></strong>
                      {(["cbe", "telebirr"] as const).map((key) => (
                        <div key={key}>
                          <span>
                            {key === "cbe" ? "CBE" : "Telebirr"}:{" "}
                            {accounts[key] || t("Not configured")}
                          </span>
                          {accounts[key] && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(
                                    accounts[key],
                                  );
                                  setCopyMessage("Copied.");
                                } catch {
                                  setCopyMessage(
                                    "Could not copy. Please select the details manually.",
                                  );
                                }
                              }}
                            >
                              <T>{"Copy"}</T></button>
                          )}
                        </div>
                      ))}
                      {copyMessage && <p role="status">{t(copyMessage)}</p>}
                    </div>
                    <p className="checkout-note">
                      <T>{"Delivery fees are shown at checkout. Pay outside the app and upload your screenshot. Stock is not reserved until approval."}</T></p>
                    <button
                      className="primary-btn full"
                      onClick={() => {
                        setCheckout(true);
                        setCheckoutPrices(priceSignature);
                        setOrderError("");
                      }}
                    >
                      <T>{"Continue to checkout"}</T><ArrowRight size={17} />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

document.addEventListener("DOMContentLoaded", () => {
  /* ================= MOBILE MENU TOGGLE ================= */
  const menuToggle = document.getElementById("menu-toggle");
  const mainNav = document.getElementById("main-nav");
  const navLinks = document.querySelectorAll(".nav-links a");

  const closeMenu = () => {
    if (!mainNav || !menuToggle) return;
    mainNav.classList.remove("open");
    menuToggle.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
  };

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      menuToggle.classList.toggle("active", isOpen);
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 992) {
        closeMenu();
      }
    });
  }

  /* ================= HERO & ABOUT BUTTON NAVIGATION ================= */
  const heroLearnMore = document.querySelector("#hero-section .btn2");
  if (heroLearnMore) {
    heroLearnMore.addEventListener("click", () => {
      document
        .getElementById("About-us-preview")
        ?.scrollIntoView({ behavior: "smooth" });
    });
  }

  const exploreAboutBtn = document.querySelector("#About-us-preview .about-btn");
  if (exploreAboutBtn) {
    exploreAboutBtn.addEventListener("click", () => {
      document
        .getElementById("compliance")
        ?.scrollIntoView({ behavior: "smooth" });
    });
  }

  /* ================= ACTIVE NAV LINK ON SCROLL ================= */
  const sections = document.querySelectorAll("section[id]");
  const updateActiveNav = () => {
    const scrollPos = window.scrollY + 140;
    sections.forEach((sec) => {
      const top = sec.offsetTop;
      const height = sec.offsetHeight;
      const id = sec.getAttribute("id");
      if (scrollPos >= top && scrollPos < top + height) {
        navLinks.forEach((link) => {
          link.classList.toggle(
            "active",
            link.getAttribute("href") === `#${id}`
          );
        });
      }
    });
  };
  window.addEventListener("scroll", updateActiveNav, { passive: true });

  /* ================= BACK TO TOP BUTTON ================= */
  const backToTopBtn = document.getElementById("back-to-top");
  if (backToTopBtn) {
    const toggleBackToTop = () => {
      backToTopBtn.classList.toggle("show", window.scrollY > 350);
    };
    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    toggleBackToTop();

    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ================= FAQ ACCORDION ================= */
  document.querySelectorAll(".faq-question").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      if (!item) return;
      const isOpen = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  });

  /* ================= GALLERY LIGHTBOX ================= */
  const lightbox = document.getElementById("gallery-lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTag = document.getElementById("lightbox-tag");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");

  const closeLightbox = () => {
    lightbox?.classList.remove("open");
    lightbox?.setAttribute("aria-hidden", "true");
  };

  document.querySelectorAll(".gallery-item").forEach((card) => {
    card.addEventListener("click", () => {
      if (!lightbox) return;
      const img = card.querySelector("img");
      const tag = card.querySelector(".gallery-overlay span")?.textContent || "";
      const title = card.querySelector(".gallery-overlay h4")?.textContent || "";
      if (lightboxImg && img) {
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt || title;
      }
      if (lightboxTag) lightboxTag.textContent = tag;
      if (lightboxTitle) lightboxTitle.textContent = title;
      lightbox.classList.add("open");
      lightbox.setAttribute("aria-hidden", "false");
    });
  });

  lightboxClose?.addEventListener("click", closeLightbox);
  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });

  /* ================= ADMIN LOGIN MODAL ================= */
  const adminModal = document.getElementById("admin-modal");
  const modalClose = document.getElementById("modal-close");
  const admBtns = document.querySelectorAll("#adm-btn, #adm-btn-desktop");
  const adminForm = document.getElementById("admin-login-form");
  const adminStatus = document.getElementById("admin-status");
  const toggleAdminPassBtn = document.getElementById("toggle-admin-pass");
  const adminPassInput = document.getElementById("admin-pass");

  toggleAdminPassBtn?.addEventListener("click", () => {
    if (!adminPassInput) return;
    const isHidden = adminPassInput.type === "password";
    adminPassInput.type = isHidden ? "text" : "password";
    toggleAdminPassBtn.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password"
    );
    const icon = toggleAdminPassBtn.querySelector("i");
    if (icon) {
      icon.className = isHidden
        ? "fa-regular fa-eye-slash"
        : "fa-regular fa-eye";
    }
  });

  const openModal = () => {
    if (!adminModal) return;
    closeMenu();
    adminModal.classList.add("open");
    adminModal.setAttribute("aria-hidden", "false");
  };

  const closeModal = () => {
    if (!adminModal) return;
    adminModal.classList.remove("open");
    adminModal.setAttribute("aria-hidden", "true");
    if (adminStatus) adminStatus.textContent = "";
  };

  admBtns.forEach((btn) => btn.addEventListener("click", openModal));
  modalClose?.addEventListener("click", closeModal);
  adminModal?.addEventListener("click", (e) => {
    if (e.target === adminModal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  const LOCAL_API_BASE = "http://localhost:5000/api";
  const PROD_API_BASE = "https://backend-theta-eight-18.vercel.app/api";

  const isLocalHost =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const apiRequest = async (path, options) => {
    if (window.ZSA_API_BASE) {
      return fetch(`${window.ZSA_API_BASE}${path}`, options);
    }
    if (!isLocalHost) {
      return fetch(`${PROD_API_BASE}${path}`, options);
    }
    try {
      return await fetch(`${LOCAL_API_BASE}${path}`, options);
    } catch {
      // Fall back to live Vercel backend if local server is not running
      return fetch(`${PROD_API_BASE}${path}`, options);
    }
  };

  adminForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("admin-user")?.value.trim() || "";
    const password = document.getElementById("admin-pass")?.value || "";

    if (!email || !password) return;

    if (adminStatus) {
      adminStatus.textContent = "Signing in...";
    }

    try {
      const response = await apiRequest("/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (adminStatus) {
          adminStatus.textContent =
            result.message || "Invalid email or password.";
        }
        return;
      }

      sessionStorage.setItem("zsa_admin_token", result.data.accessToken);
      sessionStorage.setItem("zsa_admin_email", result.data.user.email || email);
      window.location.href = "./admin/dashboard.html";
    } catch {
      if (adminStatus) {
        adminStatus.textContent =
          "Unable to reach backend server. Ensure the backend is running.";
      }
    }
  });

  /* ================= CONTACT FORM SUBMISSION ================= */
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");

  contactForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("name")?.value.trim() || "";
    const email = document.getElementById("email")?.value.trim() || "";
    const subject = document.getElementById("subject")?.value.trim() || "";
    const message = document.getElementById("message")?.value.trim() || "";

    if (formStatus) {
      formStatus.textContent = "Sending message...";
    }

    try {
      const response = await apiRequest("/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (formStatus) {
          formStatus.textContent =
            result.message || "Failed to send message. Please try again.";
        }
        return;
      }

      if (formStatus) {
        formStatus.textContent =
          result.message ||
          "Thank you! Your message has been received. Our team will get back to you shortly.";
      }
      contactForm.reset();
    } catch {
      if (formStatus) {
        formStatus.textContent =
          "Unable to reach backend server. Please try again later.";
      }
    }
  });

  /* ================= GSAP & SCROLLTRIGGER ANIMATIONS ================= */
  if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);

    // Lightweight Hero Entrance Timeline
    const heroTl = gsap.timeline({
      defaults: { ease: "power2.out", duration: 0.6 },
    });

    heroTl
      .from(".hero-badge", { y: 16, opacity: 0, duration: 0.45 })
      .from(".box1 h1", { y: 20, opacity: 0 }, "-=0.25")
      .from(".box1 h2", { y: 16, opacity: 0 }, "-=0.35")
      .from(".box1 p", { y: 16, opacity: 0 }, "-=0.35")
      .fromTo(
        ".btn2",
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, clearProps: "transform,opacity" },
        "-=0.35"
      );

    // Helper for lightweight section reveal on scroll
    const revealOnScroll = (target, triggerEl, vars = {}) => {
      gsap.from(target, {
        scrollTrigger: {
          trigger: triggerEl,
          start: "top 86%",
          once: true,
        },
        y: 26,
        opacity: 0,
        duration: 0.65,
        ease: "power2.out",
        clearProps: "transform",
        ...vars,
      });
    };

    // About Us (text + image appear when scrolled into view)
    revealOnScroll(".about-text", "#About-us-preview", { x: -28, y: 0 });
    revealOnScroll(".about-img-wrapper", "#About-us-preview", {
      x: 28,
      y: 0,
      delay: 0.1,
    });

    // Services
    revealOnScroll(".services-text", "#services-section");
    revealOnScroll("#services-section .card", ".boxes-container", {
      stagger: 0.1,
    });
    revealOnScroll(".services-btn-wrap", ".services-btn-wrap");

    // Gallery
    revealOnScroll("#gallery .section-header", "#gallery");
    revealOnScroll(".gallery-item", ".gallery-grid", { stagger: 0.1 });

    // Licence & Compliance
    revealOnScroll("#compliance .section-header", "#compliance");
    revealOnScroll(".compliance-item", ".compliance-list", {
      x: -24,
      y: 0,
      stagger: 0.08,
    });
    revealOnScroll(".compliance-card", "#compliance", {
      x: 24,
      y: 0,
      delay: 0.1,
    });

    // Contact
    revealOnScroll("#contact .section-header", "#contact");
    revealOnScroll(".contact-info-card", ".contact-grid", {
      x: -24,
      y: 0,
      stagger: 0.08,
    });
    revealOnScroll(".contact-form-card", ".contact-grid", {
      x: 24,
      y: 0,
      delay: 0.1,
    });
  }
});

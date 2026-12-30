"use strict";

const select = (selector, context = document) => context.querySelector(selector);
const selectAll = (selector, context = document) => [
    ...context.querySelectorAll(selector),
];

/* =========================================================
   TEMA
========================================================= */
const root = document.documentElement;
const themeToggle = select(".theme-toggle");
const themeColor = select('meta[name="theme-color"]');
const themeStorageKey = "solutech-theme";

const getSavedTheme = () => {
    try {
        return localStorage.getItem(themeStorageKey);
    } catch {
        return null;
    }
};

const applyTheme = (theme, persist = false) => {
    const isDark = theme === "dark";
    root.dataset.theme = isDark ? "dark" : "light";
    root.style.colorScheme = isDark ? "dark" : "light";
    themeColor?.setAttribute("content", isDark ? "#050b1a" : "#dfe3e8");

    if (themeToggle) {
        themeToggle.setAttribute(
            "aria-label",
            isDark ? "Ativar tema claro" : "Ativar tema escuro",
        );
    }

    const captcha = select(".h-captcha");
    captcha?.setAttribute("data-theme", isDark ? "dark" : "light");

    if (persist) {
        try {
            localStorage.setItem(themeStorageKey, isDark ? "dark" : "light");
        } catch {
            // O tema continua ativo na sessão mesmo se o armazenamento estiver bloqueado.
        }
    }
};

applyTheme(getSavedTheme() || root.dataset.theme || "dark");

themeToggle?.addEventListener("click", () => {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
});

/* =========================================================
   MENU MOBILE E NAVEGAÇÃO ATIVA
========================================================= */
const menuToggle = select(".menu-toggle");
const navMenu = select(".nav-menu");
const menuLinks = selectAll('.nav-menu a[href^="#"]');

const closeMenu = () => {
    if (!menuToggle || !navMenu) return;
    navMenu.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Abrir menu");
    document.body.classList.remove("menu-open");
};

if (menuToggle && navMenu) {
    menuToggle.addEventListener("click", () => {
        const isOpen = navMenu.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
        document.body.classList.toggle("menu-open", isOpen);
    });

    menuLinks.forEach((link) => link.addEventListener("click", closeMenu));

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && navMenu.classList.contains("open")) {
            closeMenu();
            menuToggle.focus();
        }
    });

    document.addEventListener("click", (event) => {
        if (
            navMenu.classList.contains("open") &&
            !navMenu.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {
            closeMenu();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 960) closeMenu();
    });
}

if ("IntersectionObserver" in window) {
    const sections = menuLinks
        .map((link) => select(link.getAttribute("href")))
        .filter(Boolean);

    const sectionObserver = new IntersectionObserver(
        (entries) => {
            const visibleSection = entries
                .filter((entry) => entry.isIntersecting)
                .sort(
                    (a, b) =>
                        b.intersectionRect.height - a.intersectionRect.height ||
                        b.intersectionRatio - a.intersectionRatio,
                )[0];
            if (!visibleSection) return;

            menuLinks.forEach((link) => {
                const isActive =
                    !link.classList.contains("nav-menu__cta") &&
                    link.getAttribute("href") === `#${visibleSection.target.id}`;
                link.classList.toggle("active", isActive);
                if (isActive) link.setAttribute("aria-current", "true");
                else link.removeAttribute("aria-current");
            });
        },
        { rootMargin: "-28% 0px -62% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    sections.forEach((section) => sectionObserver.observe(section));
}

/* =========================================================
   ABERTURA: AS DUAS PEÇAS SE ENCAIXAM
========================================================= */
const mark = select(".mark");

if (mark) {
    // Espera as imagens para o encaixe não acontecer com uma peça faltando.
    const pieces = selectAll("img", mark).map((image) => image.decode().catch(() => {}));
    Promise.all(pieces).then(() => mark.classList.add("is-ready"));
}

/* =========================================================
   EXEMPLO: PEDIDOS
========================================================= */
const ordersDemo = select("#demo-orders");

if (ordersDemo) {
    const stages = ["Separação", "Conferência", "Em rota", "Entregue"];
    const orders = selectAll("li", ordersDemo);
    const summary = select(".orders-summary", ordersDemo);

    const updateSummary = () => {
        const delivered = orders.filter((order) => Number(order.dataset.step) === 3).length;
        const open = orders.length - delivered;
        const parts = [];
        if (open) parts.push(`${open} em andamento`);
        if (delivered) parts.push(`${delivered} ${delivered === 1 ? "entregue" : "entregues"}`);
        summary.textContent = parts.join(", ");
    };

    orders.forEach((order) => {
        select(".order-next", order).addEventListener("click", ({ currentTarget }) => {
            const step = Math.min(Number(order.dataset.step) + 1, 3);
            order.dataset.step = String(step);
            select(".order-stage", order).textContent = stages[step];
            currentTarget.setAttribute("aria-disabled", String(step === 3));
            if (step === 3) currentTarget.textContent = "Concluído";
            updateSummary();
        });
    });
}

/* =========================================================
   EXEMPLO: TRIAGEM COM IA
========================================================= */
const triageDemo = select("#demo-triage");

if (triageDemo) {
    const messages = selectAll(".triage-inbox button", triageDemo);
    const fields = selectAll("[data-field]", triageDemo);
    const confirmButton = select(".triage-confirm", triageDemo);

    const setConfirmed = (isConfirmed) => {
        confirmButton.classList.toggle("is-done", isConfirmed);
        confirmButton.textContent = isConfirmed ? "Confirmado" : "Confirmar";
    };

    messages.forEach((message) => {
        message.addEventListener("click", () => {
            messages.forEach((item) => item.setAttribute("aria-pressed", String(item === message)));
            fields.forEach((field) => {
                field.textContent = message.dataset[field.dataset.field];
            });
            setConfirmed(message.dataset.confirmed === "true");
        });
    });

    confirmButton.addEventListener("click", () => {
        const current = messages.find((item) => item.getAttribute("aria-pressed") === "true");
        current.dataset.confirmed = "true";
        setConfirmed(true);
    });
}

/* =========================================================
   EXEMPLO: DIAGNÓSTICO DE CONSULTORIA
========================================================= */
const diagnosisDemo = select("#demo-diagnosis");

if (diagnosisDemo) {
    const workDays = 22;
    const hoursPerDay = 8;
    const ordersInput = select("#dial-orders", diagnosisDemo);
    const minutesInput = select("#dial-minutes", diagnosisDemo);
    // A recomendação cresce com o tamanho do problema. "until" é o limite em horas por mês.
    const advices = [
        {
            until: 15,
            title: "Organizar a planilha e seguir em frente",
            text: "O tempo perdido ainda é pequeno. Um sistema custaria mais do que resolve.",
        },
        {
            until: 45,
            title: "Criar um formulário de pedidos",
            text: "O cliente preenche uma vez e a planilha se atualiza, sem ninguém redigitar.",
        },
        {
            until: Infinity,
            title: "Integrar o WhatsApp ao sistema de pedidos",
            text: "O pedido entra sozinho e a equipe só confere as exceções.",
        },
    ];

    const updateDiagnosis = () => {
        const hours = (Number(ordersInput.value) * Number(minutesInput.value) * workDays) / 60;
        const rounded = Math.round(hours);
        const days = Math.round(hours / hoursPerDay);
        const advice = advices.find(({ until }) => hours < until);

        [ordersInput, minutesInput].forEach((input) => {
            select(`output[for="${input.id}"]`, diagnosisDemo).textContent = input.value;
        });
        select(".diagnosis-cost strong", diagnosisDemo).textContent = `${rounded} ${rounded === 1 ? "hora" : "horas"}`;
        select(".diagnosis-cost span", diagnosisDemo).textContent = days
            ? `por mês, ou ${days} ${days === 1 ? "dia" : "dias"} de trabalho de uma pessoa`
            : "por mês, menos de um dia de trabalho";
        select(".diagnosis-advice h5", diagnosisDemo).textContent = advice.title;
        select(".diagnosis-advice p", diagnosisDemo).textContent = advice.text;
    };

    [ordersInput, minutesInput].forEach((input) => input.addEventListener("input", updateDiagnosis));
    updateDiagnosis();
}

/* =========================================================
   EXEMPLO: PREVISÃO DE ESTOQUE
========================================================= */
const stockDemo = select("#demo-stock");

if (stockDemo) {
    // history: estoque dos últimos 6 dias até hoje. delivery: prazo do fornecedor, em dias.
    const products = {
        arroz: { history: [352, 310, 281, 243, 212, 171, 140], perDay: 35, delivery: 6 },
        cafe: { history: [199, 183, 160, 146, 125, 109, 90], perDay: 18, delivery: 4 },
        leite: { history: [73, 67, 64, 61, 55, 53, 48], perDay: 4, delivery: 2 },
    };
    const chart = select(".stock-chart", stockDemo);
    const buttons = selectAll("[data-product]", stockDemo);
    const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
    let current = "arroz";

    const drawStock = () => {
        const { history, perDay, delivery } = products[current];
        const stock = history[history.length - 1];
        const lastDay = Math.floor(stock / perDay);
        const width = chart.clientWidth;
        const height = chart.clientHeight;
        if (!width || !window.Sketch) return;

        // Uma barra por dia: 6 dias passados, hoje e 12 dias de previsão.
        const { createRandom, line, hatch } = window.Sketch;
        const random = createRandom(4211);
        const left = 12;
        const floor = height - 34;
        const slot = (width - left - 24) / 19;
        const barWidth = slot * 0.66;
        const x = (day) => left + 6 + (day + 6.5) * slot;
        const barHeight = (units) => (units / history[0]) * (floor - 44);
        const pen = (className, d) => `<path class="${className}" d="${d}" />`;

        const bar = (day, units, className, gap) => {
            const h = barHeight(units);
            const x0 = x(day) - barWidth / 2;
            const x1 = x0 + barWidth;
            const y0 = floor - h;
            const outline =
                line(random, x0, floor, x0 + 0.8, y0, 1) +
                line(random, x0 - 1.5, y0 + 0.6, x1 + 1.5, y0 - 0.6, 0.8) +
                line(random, x1, y0, x1 - 0.6, floor, 1);
            return pen(`${className}-fill`, hatch(random, x0, y0, barWidth, h, gap)) + pen(className, outline);
        };

        const past = history
            .map((units, index) => bar(index - 6, units, index === 6 ? "stock-today" : "stock-past", index === 6 ? 4 : 8))
            .join("");
        let future = "";
        for (let day = 1; day < lastDay; day += 1) future += bar(day, stock - perDay * day, "stock-next", 13);

        // Um X vermelho em cada dia sem estoque, até a entrega chegar.
        let empty = "";
        const arm = Math.min(barWidth / 2, 9);
        for (let day = lastDay; day <= Math.max(lastDay, delivery - 1); day += 1) {
            const cy = floor - arm - 9;
            empty +=
                line(random, x(day) - arm, cy - arm, x(day) + arm, cy + arm, 1) +
                line(random, x(day) + arm, cy - arm, x(day) - arm, cy + arm, 1);
        }

        // Seta da entrega, apontando para o dia em que ela chega.
        const tip = floor - (delivery < lastDay ? barHeight(stock - perDay * delivery) : 0) - 9;
        const ax = x(delivery);
        const wing = Math.min(slot * 0.62, 13);
        const stem = wing * 0.5;
        const neck = tip - wing * 1.2;
        const arrow = `M${ax - stem} 31L${ax + stem} 30L${ax + stem - 1} ${neck}L${ax + wing} ${neck - 1}L${ax} ${tip}L${ax - wing} ${neck + 1}L${ax - stem + 1} ${neck}Z`;

        const axisEnd = width - 6;
        const axes =
            line(random, left, floor + 5, left - 1, 14, 1.2) +
            `M${left - 6} 24L${left - 1} 13L${left + 5} 23` +
            line(random, left - 6, floor, axisEnd, floor + 0.5, 1.2) +
            `M${axisEnd - 10} ${floor - 6}L${axisEnd} ${floor}L${axisEnd - 11} ${floor + 6}`;
        const endsAtEdge = lastDay > 10;

        chart.setAttribute("viewBox", `0 0 ${width} ${height}`);
        chart.innerHTML = `
            ${past}
            <g class="stock-future">${future}</g>
            ${pen("stock-axis", axes)}
            ${pen("stock-arrow", arrow)}
            ${pen("stock-arrow-fill", hatch(random, ax - stem, 32, stem * 2, Math.max(neck - 32, 0), 6))}
            ${pen("stock-end", empty)}
            <text x="${ax}" y="20" text-anchor="middle">Entrega</text>
            <text x="${x(0)}" y="${height - 8}" text-anchor="middle">Hoje</text>
            <text class="stock-end-label" x="${endsAtEdge ? x(lastDay) + slot / 2 : x(lastDay)}" y="${height - 8}" text-anchor="${endsAtEdge ? "end" : "middle"}">Acaba</text>`;
    };

    const updateStock = () => {
        const { history, perDay, delivery } = products[current];
        const stock = history[history.length - 1];
        const lastDay = Math.floor(stock / perDay);
        const slack = lastDay - delivery;
        let decision = `Pode esperar. Compre em até ${slack} dias.`;
        if (slack === 1) decision = "Faça o pedido até amanhã.";
        if (slack === 0) decision = "Faça o pedido hoje.";
        if (slack < 0) decision = "Compre hoje de um fornecedor mais rápido.";

        select(".stock-decision", stockDemo).textContent = decision;
        select(".stock-reason", stockDemo).textContent =
            `Restam ${stock} unidades e saem ${perDay} por dia. O estoque acaba em ${plural(lastDay, "dia", "dias")}, ` +
            `${slack < 0 ? "mas" : "e"} a entrega leva ${delivery}.`;
        drawStock();
    };

    buttons.forEach((button) =>
        button.addEventListener("click", () => {
            if (button.dataset.product === current) return;
            current = button.dataset.product;
            buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
            updateStock();

            // A previsão se desenha a partir de hoje: é ela que muda a decisão.
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            select(".stock-future", chart).animate(
                [{ clipPath: "inset(-10px 100% -10px 0)" }, { clipPath: "inset(-10px 0 -10px 0)" }],
                { duration: 420, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
            );
            select(".stock-end", chart).animate([{ opacity: 0 }, { opacity: 1 }], {
                duration: 160,
                delay: 340,
                fill: "backwards",
                easing: "ease",
            });
        }),
    );

    updateStock();
    if ("ResizeObserver" in window) new ResizeObserver(drawStock).observe(chart);
}

/* =========================================================
   FORMULÁRIO DE CONTATO
========================================================= */
const contactForm = select("#contact-form");

const formatBrazilPhone = (value) => {
    let digits = value.replace(/\D/g, "");
    if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);
    digits = digits.slice(0, 11);
    if (!digits) return "";
    if (digits.length < 3) return `(${digits}`;

    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (number.length < 5) return `(${ddd}) ${number}`;
    if (digits.length <= 10) return `(${ddd}) ${number.slice(0, 4)}-${number.slice(4)}`;
    return `(${ddd}) ${number.slice(0, 5)}-${number.slice(5, 9)}`;
};

if (contactForm) {
    const submitButton = select('button[type="submit"]', contactForm);
    const formStatus = select("#form-status");
    const phoneInput = select("#contact-phone", contactForm);
    const consent = select("#contact-consent", contactForm);
    const consentMessage = "Autorize o uso dos dados para que a equipe possa responder.";
    let isSubmitting = false;

    const setStatus = (type, message) => {
        formStatus.className = type ? `form-status ${type}` : "form-status";
        formStatus.textContent = message;
    };

    phoneInput?.addEventListener("input", () => {
        // Só formata com o cursor no fim, para não atrapalhar correções no meio do número.
        if (phoneInput.selectionStart !== phoneInput.value.length) return;
        phoneInput.value = formatBrazilPhone(phoneInput.value);
    });

    selectAll("input, textarea", contactForm).forEach((field) => {
        if (field.type === "checkbox" || field.type === "hidden") return;
        field.addEventListener("blur", () => {
            field.value = field.value.trim();
            if (field === phoneInput) field.value = formatBrazilPhone(field.value);
        });
    });

    if (consent) {
        consent.setCustomValidity(consent.checked ? "" : consentMessage);
        consent.addEventListener("change", () => {
            consent.setCustomValidity(consent.checked ? "" : consentMessage);
        });
    }

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        const honeypotText = contactForm.elements.solutech_leave_blank?.value.trim();
        if (contactForm.elements.botcheck?.checked || honeypotText) {
            setStatus("is-success", "Mensagem enviada! A equipe SoluTech entrará em contato em breve.");
            contactForm.reset();
            if (consent) consent.setCustomValidity(consentMessage);
            return;
        }

        selectAll("input, textarea", contactForm).forEach((field) => {
            if (field.type === "checkbox" || field.type === "hidden") return;
            field.value = field.value.trim();
        });
        if (phoneInput) phoneInput.value = formatBrazilPhone(phoneInput.value);

        if (!contactForm.checkValidity()) {
            contactForm.reportValidity();
            return;
        }

        const captchaField = select(".h-captcha", contactForm);
        const captchaToken = select('textarea[name="h-captcha-response"]', contactForm)?.value.trim();

        if (!captchaToken) {
            const captchaLoaded = Boolean(captchaField?.querySelector("iframe") || window.hcaptcha);
            setStatus(
                "is-error",
                captchaLoaded
                    ? "Confirme a verificação de segurança antes de enviar."
                    : "A verificação de segurança não carregou. Atualize a página e tente novamente.",
            );
            formStatus.focus();
            return;
        }

        const originalButtonContent = submitButton.innerHTML;
        isSubmitting = true;
        submitButton.disabled = true;
        submitButton.setAttribute("aria-busy", "true");
        submitButton.textContent = "Enviando...";
        setStatus("", "Enviando sua mensagem com segurança...");

        const requestController = new AbortController();
        const requestTimeout = window.setTimeout(() => requestController.abort(), 15000);

        try {
            const response = await fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: { Accept: "application/json" },
                body: new FormData(contactForm),
                signal: requestController.signal,
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Falha no envio do formulário");
            }

            setStatus("is-success", "Mensagem enviada! A equipe SoluTech entrará em contato em breve.");
            contactForm.reset();
            if (consent) consent.setCustomValidity(consentMessage);
            window.hcaptcha?.reset();
            formStatus.focus();
        } catch (error) {
            setStatus(
                "is-error",
                error.name === "AbortError"
                    ? "O envio demorou mais que o esperado. Verifique sua conexão e tente novamente."
                    : "Não foi possível enviar agora. Refaça a verificação de segurança e tente novamente.",
            );
            window.hcaptcha?.reset();
            formStatus.focus();
        } finally {
            window.clearTimeout(requestTimeout);
            isSubmitting = false;
            submitButton.disabled = false;
            submitButton.removeAttribute("aria-busy");
            submitButton.innerHTML = originalButtonContent;
        }
    });
}

"use strict";

/* =========================================================
   MOVIMENTO DA PÁGINA
   A ideia do filme nas áreas claras: tudo chega solto e se encaixa conforme
   a pessoa rola, e cada ação corre por um circuito até o resultado.
   --k vai de 1 (solto) a 0 (encaixado). O CSS decide o que isso significa.
========================================================= */
(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const all = (selector, scope = document) => [...scope.querySelectorAll(selector)];
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    // Sem placa de vídeo a página fica montada, e só as respostas às ações se movem.
    const isLight = !window.SoluTechGraphics.isSupported();
    const hasMouse = !isLight && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let state = 11;
    const between = (a, b) => {
        state = (state * 16807) % 2147483647;
        return a + ((b - a) * state) / 2147483647;
    };

    /* ---------- Títulos: palavras soltas que formam a frase ---------- */
    const split = (title) => {
        const words = title.textContent.trim().split(/\s+/);
        title.replaceChildren(
            ...words.flatMap((word, index) => {
                const span = document.createElement("span");
                span.className = "word";
                span.textContent = word;
                span.style.cssText = `--n:${(index / words.length).toFixed(3)};--x:${between(-90, 90).toFixed(0)}px;--y:${between(30, 120).toFixed(0)}px;--r:${between(-14, 14).toFixed(1)}deg`;
                return index ? [" ", span] : [span];
            }),
        );
    };
    const titles = all("main h2, .solution-copy h3");
    if (!isLight) titles.forEach(split);

    /* ---------- Peças de cada janela ---------- */
    const windows = all(".window");
    windows.forEach((panel, order) => {
        panel.style.setProperty("--side", order % 2 ? 1 : -1);
        const parts = all(".panel-head, .orders li, .triage-inbox button, .triage dl div, .triage-confirm, .diagnosis-cost, .dial, .diagnosis-advice, .segmented, .stock-reading, .stock-chart, .form-field, .consent-field", panel);
        parts.forEach((part, index) => {
            part.classList.add("piece");
            part.style.setProperty("--n", (index / parts.length).toFixed(3));
            part.style.setProperty("--x", `${between(-150, 150).toFixed(0)}px`);
            part.style.setProperty("--y", `${between(-60, 130).toFixed(0)}px`);
            part.style.setProperty("--r", `${between(-13, 13).toFixed(1)}deg`);
        });
    });

    /* ---------- Rolagem ---------- */
    // from e to: em que altura da tela o topo do elemento começa e termina de se encaixar.
    const actors = [
        ...titles.filter((title) => !title.closest(".about")).map((node) => ({ node, from: 1.02, to: 0.62 })),
        ...windows.map((node) => ({ node, from: 1.05, to: node.classList.contains("contact-window") ? 0.7 : 0.42, isWindow: true })),
        ...all(".halves, .values, .shelf").map((node) => ({ node, from: 1, to: 0.45 })),
        ...all(".about h2").map((node) => ({ node, from: 0.82, to: 0.3 })),
    ].map((actor) => ({ ...actor, k: 1, tiltX: 0, tiltY: 0, aimX: 0, aimY: 0, shown: null }));

    const pageTop = (node) => {
        let top = 0;
        for (let at = node; at; at = at.offsetParent) top += at.offsetTop;
        return top;
    };
    let limit = 1;
    const measure = () => {
        limit = Math.max(root.scrollHeight - innerHeight, 1);
        actors.forEach((actor) => {
            actor.top = pageTop(actor.node);
            actor.height = actor.node.offsetHeight;
        });
        wake();
    };

    const settled = (actor) => {
        // As barras do estoque sobem quando a janela termina de se montar.
        if (actor.node.contains(chart)) growBars();
    };
    const write = (actor) => {
        const isRest = actor.k < 0.002 && Math.abs(actor.tiltX) + Math.abs(actor.tiltY) < 0.02;
        const key = isRest ? "rest" : `${actor.k.toFixed(4)}|${actor.tiltX.toFixed(2)}|${actor.tiltY.toFixed(2)}`;
        if (key === actor.shown) return;
        actor.shown = key;
        actor.node.style.setProperty("--k", isRest ? 0 : actor.k.toFixed(4));
        if (actor.isWindow) {
            actor.node.style.setProperty("--tilt-x", actor.tiltX.toFixed(2));
            actor.node.style.setProperty("--tilt-y", actor.tiltY.toFixed(2));
        }
        const wasSettled = actor.node.classList.contains("is-settled");
        actor.node.classList.toggle("is-settled", isRest);
        if (isRest && !wasSettled) settled(actor);
    };

    let frame = 0;
    let last = 0;
    const tick = (now) => {
        const passed = Math.min((now - last) / 1000, 0.05);
        last = now;
        const ease = 1 - Math.exp(-9 * passed);
        const view = innerHeight;
        const atEnd = scrollY > limit - 4;
        let isBusy = false;
        actors.forEach((actor) => {
            const y = actor.top - scrollY;
            // Fora da tela não há o que animar: acima fica pronto, abaixo espera solto.
            if (y > view * 1.2) actor.k = 1;
            else if (y + actor.height < -200) actor.k = 0;
            else {
                const raw = atEnd ? 1 : clamp((actor.from * view - y) / ((actor.from - actor.to) * view));
                const aim = 1 - raw * raw * (3 - 2 * raw);
                actor.k += (aim - actor.k) * ease;
                actor.tiltX += (actor.aimX - actor.tiltX) * ease;
                actor.tiltY += (actor.aimY - actor.tiltY) * ease;
                if (Math.abs(aim - actor.k) + Math.abs(actor.aimX - actor.tiltX) + Math.abs(actor.aimY - actor.tiltY) > 0.003) isBusy = true;
                else actor.k = aim;
            }
            write(actor);
        });
        root.style.setProperty("--read", clamp(scrollY / limit).toFixed(4));
        frame = isBusy ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
        if (frame) return;
        last = performance.now() - 16;
        frame = requestAnimationFrame(tick);
    };

    /* ---------- Janelas inclinam para o cursor ---------- */
    if (hasMouse) {
        actors.filter(({ isWindow, node }) => isWindow && !node.classList.contains("contact-window")).forEach((actor) => {
            const { node } = actor;
            node.addEventListener("pointermove", (event) => {
                const box = node.getBoundingClientRect();
                const x = (event.clientX - box.left) / box.width;
                const y = (event.clientY - box.top) / box.height;
                node.style.setProperty("--light-x", `${(x * 100).toFixed(1)}%`);
                node.style.setProperty("--light-y", `${(y * 100).toFixed(1)}%`);
                // Arrastando um controle, a janela fica firme.
                const hold = event.buttons ? 0 : 1;
                actor.aimX = (0.5 - y) * 5 * hold;
                actor.aimY = (x - 0.5) * 6 * hold;
                wake();
            }, { passive: true });
            node.addEventListener("pointerleave", () => {
                actor.aimX = 0;
                actor.aimY = 0;
                wake();
            });
        });

        // Os botões principais puxam de leve para o cursor.
        all(".btn").forEach((button) => {
            button.addEventListener("pointermove", (event) => {
                const box = button.getBoundingClientRect();
                button.style.translate = `${((event.clientX - box.left - box.width / 2) * 0.14).toFixed(1)}px ${((event.clientY - box.top - box.height / 2) * 0.22).toFixed(1)}px`;
            }, { passive: true });
            button.addEventListener("pointerleave", () => {
                button.style.translate = "";
            });
        });
    }

    /* ---------- Circuito: a energia sai da ação e chega ao resultado ---------- */
    const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
    const NS = "http://www.w3.org/2000/svg";
    const place = (node, panel) => {
        // offset* ignora a inclinação da janela, então o traço acompanha o plano dela.
        let x = 0;
        let y = 0;
        for (let at = node; at && at !== panel; at = at.offsetParent) {
            x += at.offsetLeft;
            y += at.offsetTop;
        }
        return { x, y, width: node.offsetWidth, height: node.offsetHeight };
    };
    const energy = (from, to, delay = 0) => {
        const panel = from.closest(".window");
        const a = place(from, panel);
        const b = place(to, panel);
        const start = { x: a.x + a.width - 6, y: a.y + a.height / 2 };
        const goesRight = b.x > start.x;
        const end = { x: goesRight ? b.x - 10 : b.x + b.width + 10, y: b.y + b.height / 2 };
        const rise = end.y - start.y;
        const run = Math.min(Math.abs(rise) * 1.11, Math.max(Math.abs(end.x - start.x) - 8, 0));
        const turn = goesRight ? end.x - run - 4 : start.x + 14;
        const bend = goesRight ? turn + run : Math.max(end.x, turn - run);
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("class", "energy");
        svg.setAttribute("aria-hidden", "true");
        svg.innerHTML = `<path pathLength="1" d="M${start.x} ${start.y}H${turn}L${bend} ${end.y}H${end.x}"/><circle cx="${end.x}" cy="${end.y}" r="5"/>`;
        panel.append(svg);
        const [path, node] = svg.children;
        path.animate([{ strokeDashoffset: 1.3 }, { strokeDashoffset: 0 }, { strokeDashoffset: -1 }], { duration: 760, delay, easing: "ease-in-out", fill: "both" });
        node.animate([{ transform: "scale(0)", opacity: 1 }, { transform: "scale(1.6)", opacity: 1, offset: 0.4 }, { transform: "scale(1)", opacity: 0 }], { duration: 620, delay: delay + 330, easing: EASE, fill: "both" })
            .finished.then(() => svg.remove(), () => svg.remove());
    };
    const flip = (node, delay = 0) =>
        node.animate([{ transform: "perspective(300px) rotateX(-90deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, delay, easing: EASE, fill: "backwards" });

    all(".order-next").forEach((button) =>
        button.addEventListener("click", () => {
            if (button.getAttribute("aria-disabled") === "true" && button.dataset.done) return;
            if (button.getAttribute("aria-disabled") === "true") button.dataset.done = "1";
            const row = button.closest("li");
            flip(row.querySelector(".order-stage"));
            energy(button, button.closest(".window-body").querySelector(".orders-summary"));
            row.animate([{ transform: "translateZ(0) translateX(0)" }, { transform: "translateX(10px)" }, { transform: "translateX(0)" }], { duration: 420, easing: EASE });
        }),
    );

    const triage = document.querySelector("#demo-triage");
    all(".triage-inbox button", triage).forEach((button) =>
        button.addEventListener("click", () => {
            all("dd", triage).forEach((field, index) => {
                energy(button, field, index * 90);
                flip(field, 300 + index * 90);
            });
        }),
    );

    const chart = document.querySelector(".stock-chart");
    const growBars = () => {
        all(".stock-past, .stock-today, .stock-next", chart).forEach((bar, index) => {
            bar.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 620, delay: index * 34, easing: EASE, fill: "backwards" });
        });
    };
    all("#demo-stock [data-product]").forEach((button) => button.addEventListener("click", growBars));

    /* ---------- Início ---------- */
    if (isLight) return;
    root.classList.add("moves");
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", measure);
    new ResizeObserver(measure).observe(document.body);
    measure();
})();

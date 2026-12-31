"use strict";

/* =========================================================
   APRESENTAÇÃO DA MARCA
   Carrega a cena 3D só quando o filme vai tocar, segue o relógio e entrega
   a página no fim, com o símbolo pousando no símbolo da home.
   Rolar, tocar em "Pular" ou usar o teclado encerra na hora.
========================================================= */
(() => {
    const root = document.documentElement;
    const film = document.querySelector(".film");
    if (!film) return;

    const version = document.currentScript.src.split("?")[1] ?? "";
    const skipButton = film.querySelector(".film-skip");
    const replayButton = document.querySelector(".film-replay");
    const lines = [...film.querySelectorAll(".film-line")];
    const markPieces = [...document.querySelectorAll(".mark use, .mark g")];
    const LEAVE = 600;
    const PATIENCE = 6000;
    let run = 0;
    let scene = null;
    let frame = 0;
    let isReplay = false;
    let lettersPromise;

    lines.forEach((line) => {
        const words = line.textContent.split(" ");
        line.replaceChildren(
            ...words.flatMap((word, index) => {
                const span = document.createElement("span");
                span.textContent = word;
                span.style.setProperty("--i", index);
                return index ? [" ", span] : [span];
            }),
        );
    });

    const load = (src) =>
        new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = `${src}?${version}`;
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
        });
    let codePromise;
    // Sem placa de vídeo o navegador desenha pelo processador e trava: melhor abrir a página.
    const hasGraphics = () => {
        const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
        probe?.getExtension("WEBGL_lose_context")?.loseContext();
        return Boolean(probe);
    };
    const prepare = () => {
        if (!hasGraphics()) return Promise.reject(new Error("Sem aceleração de vídeo"));
        codePromise ??= Promise.all([load("js/vendor/three.min.js"), load("js/film-scene.js")]);
        lettersPromise ??= fetch(`img/marca/letras.json?${version}`).then((answer) => answer.json());
        return Promise.all([lettersPromise, codePromise, document.fonts.load('600 46px "Cascadia Code"').catch(() => {})]);
    };

    const isOpen = () => root.classList.contains("film-on") && !film.classList.contains("is-leaving");

    const finish = ({ landed = false } = {}) => {
        if (!isOpen()) return;
        run += 1;
        try {
            sessionStorage.setItem("solutech-film", "1");
        } catch {
            // Sem armazenamento, a apresentação só volta a abrir na próxima visita.
        }
        // Se o símbolo já pousou, o da home aparece pronto. Se pularam, ele se encaixa.
        markPieces.forEach((piece) =>
            piece.getAnimations().forEach((animation) => {
                if (landed) {
                    animation.finish();
                } else {
                    animation.cancel();
                    animation.play();
                }
            }),
        );
        const hadFocus = film.contains(document.activeElement);
        film.classList.add("is-leaving");
        setTimeout(() => {
            cancelAnimationFrame(frame);
            root.classList.remove("film-on", "film-playing");
            film.classList.remove("is-leaving");
            lines.forEach((line) => line.classList.remove("is-on", "is-off"));
            scene?.dispose();
            scene = null;
            // O contexto do canvas foi solto: a próxima sessão usa um novo.
            const old = film.querySelector(".film-canvas");
            old.replaceWith(old.cloneNode());
            if (isReplay && hadFocus) replayButton?.focus({ preventScroll: true });
        }, LEAVE);
    };

    const play = async () => {
        run += 1;
        const mine = run;
        const isCurrent = () => mine === run && isOpen();
        const timeout = setTimeout(() => {
            if (isCurrent() && !root.classList.contains("film-playing")) finish();
        }, isReplay ? PATIENCE * 3 : PATIENCE); // quem pediu para rever espera mais
        try {
            const [wordmark] = await prepare();
            if (!isCurrent()) return;
            scene = window.createFilmScene(film.querySelector(".film-canvas"), { wordmark });
            await scene.ready();
            if (!isCurrent()) return;
            scene.render(0);
        } catch {
            // Sem WebGL ou sem rede, a página abre direto.
            if (isCurrent()) finish();
            return;
        } finally {
            if (root.classList.contains("film-playing") || !isCurrent()) clearTimeout(timeout);
        }
        clearTimeout(timeout);
        root.classList.add("film-playing");

        let time = 0;
        let last = performance.now();
        let slow = 0;
        let heavy = 0;
        const tick = (now) => {
            const passed = (now - last) / 1000;
            last = now;
            // Um engasgo não faz o filme pular: o relógio anda no máximo 100 ms por quadro.
            time += Math.min(passed, 0.1);
            slow = passed > 0.028 ? slow + 1 : Math.max(0, slow - 1);
            heavy = passed > 0.09 ? heavy + 1 : Math.max(0, heavy - 1);
            if (heavy > 15) {
                finish();
                return;
            }
            if (slow > 12) {
                scene.slower();
                slow = 0;
            }
            scene.aim(document.querySelector(".mark svg").getBoundingClientRect());
            scene.render(Math.min(time, scene.END));
            lines.forEach((line) => {
                line.classList.toggle("is-on", time > line.dataset.from && time < line.dataset.to);
                line.classList.toggle("is-off", time >= line.dataset.to);
            });
            if (time >= scene.END) {
                finish({ landed: true });
                return;
            }
            if (scene) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
    };

    skipButton.addEventListener("click", () => finish());
    ["wheel", "touchmove"].forEach((type) => window.addEventListener(type, () => finish(), { passive: true }));
    window.addEventListener("resize", () => scene?.resize());
    document.addEventListener("keydown", ({ key }) => {
        if (["Escape", "ArrowDown", "PageDown", "End"].includes(key)) finish();
    });
    document.addEventListener("focusin", ({ target }) => {
        if (!film.contains(target)) finish();
    });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) finish();
    });

    replayButton?.addEventListener("click", () => {
        if (root.classList.contains("film-on")) return;
        window.scrollTo({ top: 0, behavior: "instant" });
        isReplay = true;
        root.classList.add("film-on");
        skipButton.focus({ preventScroll: true });
        play();
    });

    if (root.classList.contains("film-on")) play();
})();

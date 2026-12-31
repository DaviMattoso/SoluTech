"use strict";

/* =========================================================
   APRESENTAÇÃO DA MARCA
   Passa as cenas de .film em sequência e entrega a página no fim.
   Rolar, tocar em "Pular" ou usar o teclado encerra na hora.
========================================================= */
(() => {
    const root = document.documentElement;
    const film = document.querySelector(".film");
    if (!film) return;

    const scenes = [...film.querySelectorAll(".scene")];
    const skipButton = film.querySelector(".film-skip");
    const replayButton = document.querySelector(".film-replay");
    const typed = film.querySelector(".ask-text");
    const markPieces = [...document.querySelectorAll(".mark use, .mark g")];
    const LEAVE = 320;
    let timers = [];
    let isPlaying = false;
    let isReplay = false;

    const later = (action, time) => timers.push(setTimeout(action, time));

    const type = () => {
        const letters = [...typed.dataset.text];
        typed.textContent = "";
        letters.forEach((_, index) => {
            later(() => {
                typed.textContent = letters.slice(0, index + 1).join("");
            }, 350 + index * 36);
        });
    };

    const show = (index) => {
        scenes.forEach((scene, position) => scene.classList.toggle("is-on", position === index));
        if (scenes[index]?.contains(typed)) type();
    };

    const finish = () => {
        // Vale também antes da primeira cena, enquanto as logos carregam.
        if (!root.classList.contains("film-on") || film.classList.contains("is-leaving")) return;
        isPlaying = false;
        timers.forEach(clearTimeout);
        timers = [];
        try {
            sessionStorage.setItem("solutech-film", "1");
        } catch {
            // Sem armazenamento, a apresentação só volta a abrir na próxima visita.
        }

        // O símbolo da abertura se encaixa de novo enquanto o filme sai de cena.
        markPieces.forEach((piece) =>
            piece.getAnimations().forEach((animation) => {
                animation.cancel();
                animation.play();
            }),
        );
        const hadFocus = film.contains(document.activeElement);
        film.classList.add("is-leaving");
        setTimeout(() => {
            if (isPlaying) return;
            root.classList.remove("film-on", "film-playing");
            film.classList.remove("is-leaving");
            show(-1);
            if (isReplay && hadFocus) replayButton?.focus({ preventScroll: true });
        }, LEAVE);
    };

    const play = () => {
        isPlaying = true;
        film.classList.remove("is-leaving");
        root.classList.add("film-on", "film-playing");
        let time = 0;
        scenes.forEach((scene, index) => {
            later(() => show(index), time);
            time += Number(scene.dataset.time);
        });
        later(finish, time);
    };

    skipButton.addEventListener("click", finish);
    ["wheel", "touchmove"].forEach((type) => window.addEventListener(type, finish, { passive: true }));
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
        window.scrollTo({ top: 0, behavior: "instant" });
        isReplay = true;
        play();
        skipButton.focus({ preventScroll: true });
    });

    if (root.classList.contains("film-on")) {
        // Espera as logos por pouco tempo, para nenhuma cena entrar vazia.
        const images = [...film.querySelectorAll("img")].map((image) => image.decode().catch(() => {}));
        const limit = new Promise((resolve) => setTimeout(resolve, 1200));
        Promise.race([Promise.all(images), limit]).then(() => {
            if (root.classList.contains("film-on") && !film.classList.contains("is-leaving")) play();
        });
    }
})();

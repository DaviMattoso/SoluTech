"use strict";

/* O claro é o padrão: metade noite, metade névoa, como no manual de marca.
   Aplica o tema salvo antes da primeira pintura para evitar o flash do outro tema. */
(function () {
    var theme = "light";

    try {
        if (localStorage.getItem("solutech-theme") === "dark") {
            theme = "dark";
        }
    } catch (error) {
        theme = "light";
    }

    var root = document.documentElement;
    root.dataset.theme = theme;

    /* A apresentação da marca abre a primeira visita. Quem chega por um link
       interno, já viu nesta sessão ou prefere menos movimento vai direto ao site. */
    var seen = true;
    try {
        seen = sessionStorage.getItem("solutech-film") === "1";
    } catch (error) {
        seen = false;
    }
    if (!seen && !location.hash && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        root.classList.add("film-on");
        /* Se a cena 3D demorar demais ou não carregar, a página aparece mesmo assim. */
        setTimeout(function () {
            if (!root.classList.contains("film-playing")) root.classList.remove("film-on");
        }, 8500);
    }
})();

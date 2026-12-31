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

    document.documentElement.dataset.theme = theme;
})();

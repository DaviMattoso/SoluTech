"use strict";

/* O tema escuro é o padrão, por causa da galáxia. Aplica o tema antes da primeira pintura para evitar o flash do outro tema. */
(function () {
    var theme = "dark";

    try {
        var saved = localStorage.getItem("solutech-theme");
        if (saved === "dark" || saved === "light") {
            theme = saved;
        }
    } catch (error) {
        theme = "dark";
    }

    var root = document.documentElement;
    root.classList.add("js");
    root.dataset.theme = theme;
    root.style.colorScheme = theme;

    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
        themeColor.setAttribute("content", theme === "dark" ? "#050b1a" : "#dfe3e8");
    }
})();

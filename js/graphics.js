"use strict";

/* =========================================================
   CARGA DO 3D
   O filme de abertura e o palco do site pedem os mesmos arquivos.
   Aqui eles são baixados uma vez, e só em aparelhos com placa de vídeo.
========================================================= */
window.SoluTechGraphics = (() => {
    const version = document.currentScript.src.split("?")[1] ?? "";
    let supported;
    let kitPromise;

    // Sem placa de vídeo o navegador desenha pelo processador e trava: melhor ficar sem 3D.
    const isSupported = () => {
        if (supported === undefined) {
            const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
            // Alguns navegadores não avisam que estão sem placa: o nome do desenhista entrega.
            const info = probe?.getExtension("WEBGL_debug_renderer_info");
            const name = probe?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER) ?? "";
            supported = Boolean(probe) && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
            probe?.getExtension("WEBGL_lose_context")?.loseContext();
        }
        return supported;
    };

    const load = (src) =>
        new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = `${src}?${version}`;
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
        });

    const loadKit = () => {
        if (!isSupported()) return Promise.reject(new Error("Sem aceleração de vídeo"));
        kitPromise ??= Promise.all([
            load("js/vendor/three.min.js"),
            load("js/brand-3d.js"),
            document.fonts.load('600 46px "Cascadia Code"').catch(() => {}),
        ]);
        return kitPromise;
    };

    return { version, isSupported, load, loadKit };
})();

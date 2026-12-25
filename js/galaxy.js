"use strict";

/* =========================================================
   FUNDO: GALÁXIA DE CÓDIGO
   Cada estrela é um caractere nas cores do VS Code. O cursor empurra
   os caracteres próximos e uma mola os traz de volta à órbita.
========================================================= */
(() => {
    const canvas = document.querySelector(".galaxy");
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) {
        canvas?.remove();
        return;
    }

    const root = document.documentElement;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pauseButton = document.querySelector(".galaxy-pause");

    /* ---------- Ajustes ---------- */
    const REPEL_RADIUS = 190; // alcance do cursor, em px
    const REPEL_FORCE = 3.4;
    const SPRING = 0.022; // força que devolve o caractere à órbita
    const DAMPING = 0.88;
    const ROTATION = 0.000022; // radianos por milissegundo
    const TILT = -0.42;
    const SPACING = 1.4; // distância mínima entre caracteres, em tamanhos de letra
    const QUIET_EDGE = 70; // transição, em px, em volta dos textos

    const PALETTES = {
        dark: {
            background: [5, 11, 26],
            colors: ["#569cd6", "#9cdcfe", "#ce9178", "#dcdcaa", "#c586c0", "#4ec9b0", "#b5cea8", "#d4d4d4"],
            glow: "#1b55ff",
        },
        light: {
            background: [223, 227, 232],
            colors: ["#0000ff", "#001080", "#a31515", "#795e26", "#af00db", "#267f99", "#098658", "#3b3b3b"],
            glow: "#ffffff",
        },
    };
    // Quanto cada cor aparece: azuis primeiro, como em um arquivo aberto no editor.
    const COLOR_WEIGHTS = [0.24, 0.24, 0.12, 0.1, 0.09, 0.09, 0.06, 0.06];

    const GLYPHS = [..."{}[]()<>/;:=+*&|!?#$%@_~^.,01234567895abcdefinorstvwxyzASTX"].slice(0, 56);
    const WORDS = ["=>", "</>", "{ }", "if", "let", "null", "const"];
    const GRID = 8;
    const CELL = 64;
    const GLOW_CELL = GRID * GRID - 1;

    /* ---------- Shaders ---------- */
    const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    };

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, `
        attribute vec4 a_star;
        attribute vec4 a_color;
        uniform vec2 u_view;
        uniform float u_ratio;
        varying vec4 v_color;
        varying vec2 v_cell;
        void main() {
            gl_Position = vec4(a_star.x / u_view.x * 2.0 - 1.0, 1.0 - a_star.y / u_view.y * 2.0, 0.0, 1.0);
            gl_PointSize = a_star.z * u_ratio;
            v_cell = vec2(mod(a_star.w, ${GRID}.0), floor(a_star.w / ${GRID}.0));
            v_color = a_color;
        }
    `));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
        precision mediump float;
        uniform sampler2D u_atlas;
        varying vec4 v_color;
        varying vec2 v_cell;
        void main() {
            float ink = texture2D(u_atlas, (v_cell + gl_PointCoord) / ${GRID}.0).a * v_color.a;
            gl_FragColor = vec4(v_color.rgb * ink, ink);
        }
    `));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        canvas.remove();
        return;
    }
    gl.useProgram(program);

    /* ---------- Atlas com os caracteres ---------- */
    const buildAtlas = () => {
        const atlas = document.createElement("canvas");
        atlas.width = atlas.height = GRID * CELL;
        const pen = atlas.getContext("2d");
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.fillStyle = "#ffffff";
        const family = 'Consolas, "Cascadia Code", Menlo, "DejaVu Sans Mono", monospace';

        [...GLYPHS, ...WORDS].forEach((text, index) => {
            const x = (index % GRID) * CELL + CELL / 2;
            const y = Math.floor(index / GRID) * CELL + CELL / 2;
            pen.font = `600 ${text.length === 1 ? 50 : Math.min(40, 100 / text.length)}px ${family}`;
            pen.fillText(text, x, y + 2);
        });

        const glowX = (GLOW_CELL % GRID) * CELL + CELL / 2;
        const glowY = Math.floor(GLOW_CELL / GRID) * CELL + CELL / 2;
        const glow = pen.createRadialGradient(glowX, glowY, 0, glowX, glowY, CELL / 2 - 1);
        for (let stop = 0; stop <= 8; stop += 1) {
            glow.addColorStop(stop / 8, `rgba(255, 255, 255, ${(1 - stop / 8) ** 2.4})`);
        }
        pen.fillStyle = glow;
        pen.fillRect(glowX - CELL / 2, glowY - CELL / 2, CELL, CELL);

        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    buildAtlas();

    /* ---------- Estrelas ---------- */
    // Sorteio com semente fixa: a galáxia é a mesma em toda visita.
    let seed = 7;
    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    const gaussian = () => (random() + random() + random() + random() - 2) / 2;

    const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
    const GLOWS = 26;
    const total = (isSmall ? 1100 : 3200) + GLOWS;
    let count = total;

    const radius = new Float32Array(total); // 0 a 1 no disco; negativo para estrelas soltas
    const angle = new Float32Array(total);
    const lift = new Float32Array(total);
    const size = new Float32Array(total);
    const alpha = new Float32Array(total);
    const tone = new Uint8Array(total);
    const offset = new Float32Array(total * 4); // x, y, vx, vy
    const stars = new Float32Array(total * 4); // x, y, tamanho, célula
    const colors = new Uint8Array(total * 4);

    const pickTone = () => {
        let value = random();
        for (let index = 0; index < COLOR_WEIGHTS.length; index += 1) {
            value -= COLOR_WEIGHTS[index];
            if (value <= 0) return index;
        }
        return 0;
    };

    // Malha para consultar só os vizinhos ao sortear cada posição.
    const reachAtStart = Math.max(window.innerWidth * 0.7, window.innerHeight * 0.8);
    const meshStep = 40;
    const mesh = new Map();

    const claimSpot = (list, x, y, room) => {
        const column = Math.floor(x / meshStep);
        const row = Math.floor(y / meshStep);
        for (let dx = -2; dx <= 2; dx += 1) {
            for (let dy = -2; dy <= 2; dy += 1) {
                for (const other of mesh.get(`${list}:${column + dx}:${row + dy}`) || []) {
                    if (Math.hypot(other.x - x, other.y - y) < (other.room + room) / 2) return false;
                }
            }
        }
        const key = `${list}:${column}:${row}`;
        if (!mesh.has(key)) mesh.set(key, []);
        mesh.get(key).push({ x, y, room });
        return true;
    };

    // Dois braços, como as duas peças do símbolo.
    const pickOrbit = (index, isGlow) => {
        const distance = isGlow ? random() ** 1.6 * 0.8 : 0.05 + random() ** 1.25 * 0.95;
        const spread = gaussian() * (isGlow ? 0.3 : 0.72 + 0.4 * (1 - distance));
        return { distance, theta: (index % 2) * Math.PI + Math.log(distance + 0.09) * 2.5 + spread };
    };

    for (let i = 0; i < total; i += 1) {
        const isGlow = i < GLOWS;
        const isLoose = !isGlow && random() < 0.24;
        const isWord = !isGlow && random() < 0.055;

        for (let attempt = 0; attempt < 24; attempt += 1) {
            let isPlaced = true;
            if (isLoose) {
                radius[i] = -1;
                angle[i] = random();
                lift[i] = random();
                size[i] = 9 + random() ** 3 * 13;
                alpha[i] = 0.16 + random() ** 2 * 0.5;
            } else {
                const { distance, theta } = pickOrbit(i, isGlow);
                radius[i] = distance;
                angle[i] = theta;
                lift[i] = isGlow ? gaussian() * 0.06 : 0;
                size[i] = isGlow ? 0.26 + random() * 0.3 : 9 + distance * 5 + random() ** 4 * 10;
                alpha[i] = isGlow ? 0.1 * (1.15 - distance) : 0.55 + random() * 0.45;
            }
            if (isWord) size[i] = size[i] * 1.15 + 9;

            if (!isGlow) {
                // No disco a distância é medida no plano da galáxia, que gira inteiro sem se deformar.
                const x = isLoose ? angle[i] * window.innerWidth : Math.cos(angle[i]) * radius[i] * reachAtStart;
                const y = isLoose ? lift[i] * window.innerHeight * 1.2 : Math.sin(angle[i]) * radius[i] * reachAtStart;
                isPlaced = claimSpot(isLoose ? "solta" : "disco", x, y, size[i] * SPACING * (isLoose ? 1.4 : 1.25));
            }
            if (isPlaced) break;
            alpha[i] = 0; // sem espaço livre, este caractere não aparece
        }

        stars[i * 4 + 3] = isGlow
            ? GLOW_CELL
            : isWord
              ? GLYPHS.length + Math.floor(random() * WORDS.length)
              : Math.floor(random() * GLYPHS.length);
        tone[i] = pickTone();
    }
    mesh.clear();

    const bindAttribute = (name, type, normalized) => {
        const buffer = gl.createBuffer();
        const location = gl.getAttribLocation(program, name);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 4, type, normalized, 0, 0);
        return buffer;
    };
    const starBuffer = bindAttribute("a_star", gl.FLOAT, false);
    const colorBuffer = bindAttribute("a_color", gl.UNSIGNED_BYTE, true);
    const viewUniform = gl.getUniformLocation(program, "u_view");
    const ratioUniform = gl.getUniformLocation(program, "u_ratio");

    /* ---------- Tema ---------- */
    const toRgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
    let brightness = 1;

    const applyPalette = () => {
        const isLight = root.dataset.theme === "light";
        const palette = PALETTES[isLight ? "light" : "dark"];
        const [red, green, blue] = palette.background;
        const list = palette.colors.map(toRgb);
        const glow = toRgb(palette.glow);

        for (let i = 0; i < total; i += 1) colors.set(i < GLOWS ? glow : list[tone[i]], i * 4);
        gl.clearColor(red / 255, green / 255, blue / 255, 1);
        // No escuro as luzes se somam; no claro os caracteres são tinta.
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, isLight ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        brightness = isLight ? 0.62 : 1;
    };

    /* ---------- Medidas da página ---------- */
    const mark = document.querySelector(".mark");
    const quietElements = [...document.querySelectorAll("[data-quiet]")];
    let quietZones = [];
    let width = 0;
    let height = 0;
    let origin = { x: 0, y: 0 };

    const measure = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        const ratio = Math.min(window.devicePixelRatio || 1, isSmall ? 2 : 1.75);
        const pixelWidth = Math.round(width * ratio);
        const pixelHeight = Math.round(height * ratio);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
            gl.viewport(0, 0, pixelWidth, pixelHeight);
        }
        gl.uniform2f(viewUniform, width, height);
        gl.uniform1f(ratioUniform, ratio);

        const toPage = (element) => {
            const box = element.getBoundingClientRect();
            return {
                left: box.left,
                right: box.right,
                top: box.top + window.scrollY,
                bottom: box.bottom + window.scrollY,
            };
        };
        quietZones = quietElements.map(toPage);
        const box = mark ? toPage(mark) : { left: 0, right: width, top: 0, bottom: height };
        origin = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    };

    /* ---------- Cursor ---------- */
    const pointer = { x: 0, y: 0, strength: 0, active: false };

    const movePointer = (x, y) => {
        pointer.x = x;
        pointer.y = y;
        pointer.active = true;
    };
    const releasePointer = () => {
        pointer.active = false;
    };

    window.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "touch") movePointer(event.clientX, event.clientY);
    }, { passive: true });
    root.addEventListener("pointerleave", releasePointer);
    window.addEventListener("blur", releasePointer);
    // No celular o dedo faz o papel do cursor, sem atrapalhar a rolagem.
    ["touchstart", "touchmove"].forEach((type) =>
        window.addEventListener(type, ({ touches }) => movePointer(touches[0].clientX, touches[0].clientY), { passive: true }),
    );
    ["touchend", "touchcancel"].forEach((type) => window.addEventListener(type, releasePointer, { passive: true }));

    /* ---------- Quadro ---------- */
    let spin = 0;
    const smooth = (value) => value * value * (3 - 2 * value);

    const draw = (step, elapsed) => {
        const scroll = window.scrollY;
        const travel = smooth(Math.min(Math.max(scroll / (height * 1.15), 0), 1));
        const journey = scroll / Math.max(root.scrollHeight - height, 1);

        // A galáxia nasce atrás do símbolo e envolve a página conforme a rolagem.
        const centerX = origin.x + (width * 0.5 - origin.x) * travel;
        const centerY = origin.y + (height * 0.5 - origin.y) * travel;
        const reach = Math.max(width * 0.7, height * 0.8) * (1 + travel * 0.45);
        const flatness = 0.52 + journey * 0.34;
        const dim = (1 - travel * 0.34) * brightness;
        spin += ROTATION * elapsed;
        const turn = spin + journey * 1.1;
        const tiltCos = Math.cos(TILT);
        const tiltSin = Math.sin(TILT);

        pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(0.12 * step, 1);
        const friction = DAMPING ** step;
        const zones = quietZones.filter((zone) => zone.bottom > scroll - QUIET_EDGE && zone.top < scroll + height + QUIET_EDGE);

        for (let i = 0; i < count; i += 1) {
            const slot = i * 4;
            let x;
            let y;

            if (radius[i] < 0) {
                const across = angle[i] * 1.1 + spin * size[i] * 0.012;
                x = ((across % 1.1) - 0.05) * width;
                const drift = lift[i] * 1.2 - (scroll / height) * (size[i] * 0.007);
                y = (drift - Math.floor(drift / 1.2) * 1.2 - 0.1) * height;
            } else {
                const theta = angle[i] + turn * 1.2;
                const planeX = Math.cos(theta) * radius[i] * reach;
                const planeY = Math.sin(theta) * radius[i] * reach * flatness + lift[i] * reach;
                x = centerX + planeX * tiltCos - planeY * tiltSin;
                y = centerY + planeX * tiltSin + planeY * tiltCos;
            }

            let glyphSize = size[i];
            let light = alpha[i] * dim;

            if (i < GLOWS) {
                glyphSize = Math.min(size[i] * reach, 500);
                light *= 1 - travel * 0.45;
            } else {
                const awayX = x + offset[slot] - pointer.x;
                const awayY = y + offset[slot + 1] - pointer.y;
                const distance = Math.sqrt(awayX * awayX + awayY * awayY) || 1;
                if (pointer.strength > 0.01 && distance < REPEL_RADIUS) {
                    const push = ((1 - distance / REPEL_RADIUS) * REPEL_FORCE * pointer.strength * step) / distance;
                    offset[slot + 2] += awayX * push;
                    offset[slot + 3] += awayY * push;
                }
                offset[slot + 2] = (offset[slot + 2] - offset[slot] * SPRING * step) * friction;
                offset[slot + 3] = (offset[slot + 3] - offset[slot + 1] * SPRING * step) * friction;
                offset[slot] += offset[slot + 2] * step;
                offset[slot + 1] += offset[slot + 3] * step;
                x += offset[slot];
                y += offset[slot + 1];

                // Perto dos textos os caracteres se apagam, para a leitura vir primeiro.
                let quiet = 1;
                for (const zone of zones) {
                    const gapX = Math.max(zone.left - x, x - zone.right, 0);
                    const gapY = Math.max(zone.top - scroll - y, y - zone.bottom + scroll, 0);
                    if (gapX < QUIET_EDGE && gapY < QUIET_EDGE) {
                        quiet = Math.min(quiet, 0.13 + 0.87 * Math.min(Math.hypot(gapX, gapY) / QUIET_EDGE, 1));
                    }
                }
                const pushed = Math.min((Math.abs(offset[slot]) + Math.abs(offset[slot + 1])) / 90, 1);
                light = Math.min(light * (1 + pushed * 0.9), 1) * quiet;
            }

            stars[slot] = x;
            stars[slot + 1] = y;
            stars[slot + 2] = glyphSize;
            colors[slot + 3] = light * 255;
        }

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, stars, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, count);
    };

    /* ---------- Ciclo ---------- */
    let frame = 0;
    let previous = 0;
    let slowFrames = 0;
    let isPaused = false;

    const isStill = () => isPaused || reducedMotion.matches;

    const tick = (now) => {
        const elapsed = Math.min(now - previous, 50);
        previous = now;
        draw(elapsed / 16.67, elapsed);

        // Em máquinas lentas, menos estrelas em vez de menos fluidez.
        slowFrames = elapsed > 24 ? slowFrames + 1 : Math.max(slowFrames - 0.5, 0);
        if (slowFrames > 40 && count > 1200) {
            count = Math.round(count * 0.7);
            slowFrames = 0;
        }
        frame = requestAnimationFrame(tick);
    };

    const refresh = () => {
        cancelAnimationFrame(frame);
        if (isStill()) {
            pointer.active = false;
            pointer.strength = 0;
            offset.fill(0);
            draw(0, 0);
        } else {
            previous = performance.now();
            frame = requestAnimationFrame(tick);
        }
        if (pauseButton) {
            pauseButton.hidden = reducedMotion.matches;
            pauseButton.textContent = isPaused ? "Retomar animação do fundo" : "Pausar animação do fundo";
        }
    };

    pauseButton?.addEventListener("click", () => {
        isPaused = !isPaused;
        refresh();
    });
    reducedMotion.addEventListener?.("change", refresh);
    window.addEventListener("scroll", () => {
        if (isStill()) draw(0, 0);
    }, { passive: true });

    new ResizeObserver(() => {
        measure();
        if (isStill()) draw(0, 0);
    }).observe(document.body);
    window.addEventListener("resize", measure);

    new MutationObserver(() => {
        applyPalette();
        if (isStill()) draw(0, 0);
    }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    canvas.addEventListener("webglcontextlost", () => {
        cancelAnimationFrame(frame);
        canvas.remove();
    });

    applyPalette();
    measure();
    refresh();
    canvas.classList.add("is-ready");
})();

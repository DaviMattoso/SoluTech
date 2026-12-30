"use strict";

/* Contorno desenhado à mão das janelas de código.
   Cada .window recebe um SVG atrás do conteúdo: sombra, papel, barra de abas, divisórias e traço. */
(() => {
    const SVG = "http://www.w3.org/2000/svg";

    // Aleatório com semente: o traço treme, mas não muda a cada redesenho.
    const createRandom = (seed) => () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    // Linha de A até B passando por pontos levemente fora do lugar.
    const wobble = (random, ax, ay, bx, by, amount) => {
        const length = Math.hypot(bx - ax, by - ay);
        const count = Math.max(2, Math.round(length / 110));
        const points = [];
        for (let i = 1; i < count; i += 1) {
            const t = i / count;
            points.push([
                ax + (bx - ax) * t + (random() - 0.5) * 2 * amount,
                ay + (by - ay) * t + (random() - 0.5) * 2 * amount,
            ]);
        }
        points.push([bx, by]);
        return points;
    };

    // Curva suave pelos pontos (pontos do meio como âncoras).
    const smooth = (points) => {
        let path = "";
        for (let i = 0; i < points.length - 1; i += 1) {
            const [x, y] = points[i];
            const isLast = i === points.length - 2;
            const [nx, ny] = points[i + 1];
            const ex = isLast ? nx : (x + nx) / 2;
            const ey = isLast ? ny : (y + ny) / 2;
            path += `Q${x.toFixed(1)} ${y.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
        }
        return path;
    };

    const line = (random, ax, ay, bx, by, amount = 1.4) =>
        `M${ax.toFixed(1)} ${ay.toFixed(1)}${smooth(wobble(random, ax, ay, bx, by, amount))}`;

    // Rabisco em diagonal para preencher um retângulo.
    const hatch = (random, x, y, width, height, gap) => {
        const jitter = () => (random() - 0.5) * 1.8;
        const point = (px, py) => `${(px + jitter()).toFixed(1)} ${(py + jitter()).toFixed(1)}`;
        let path = "";
        for (let c = gap * 0.7; c < width + height; c += gap) {
            const from = point(x + Math.max(0, c - height), y + Math.min(c, height));
            const to = point(x + Math.min(c, width), y + Math.max(0, c - width));
            path += `M${from}L${to}`;
        }
        return path;
    };

    // O gráfico de estoque, em script.js, usa o mesmo traço.
    window.Sketch = { createRandom, line, hatch };

    const frame = (random, width, height, amount) => {
        const jitter = () => (random() - 0.5) * 2 * amount;
        const radius = () => 9 + random() * 7;
        const corners = [
            [jitter(), jitter()],
            [width + jitter(), jitter()],
            [width + jitter(), height + jitter()],
            [jitter(), height + jitter()],
        ];
        const steps = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        let path = "";
        corners.forEach(([x, y], index) => {
            const [nx, ny] = corners[(index + 1) % 4];
            const [dx, dy] = steps[index];
            const start = radius();
            const end = radius();
            const ax = x + dx * start;
            const ay = y + dy * start;
            path += index
                ? `Q${x.toFixed(1)} ${y.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}`
                : `M${ax.toFixed(1)} ${ay.toFixed(1)}`;
            path += smooth(wobble(random, ax, ay, nx - dx * end, ny - dy * end, amount));
        });
        const [x, y] = corners[0];
        return `${path}Q${x.toFixed(1)} ${y.toFixed(1)} ${path.slice(1).split(/[A-Z]/)[0]}Z`;
    };

    const add = (svg, className, d) => {
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("class", className);
        path.setAttribute("d", d);
        svg.append(path);
    };

    const draw = (element, svg, seed) => {
        const width = element.clientWidth;
        const height = element.clientHeight;
        if (!width || !height) return;

        const random = createRandom(seed);
        const outline = frame(random, width, height, 2.4);
        svg.replaceChildren();
        add(svg, "sketch-shadow", outline);
        add(svg, "sketch-paper", outline);

        const heads = [...element.querySelectorAll(".pane-head")];
        heads.forEach((head) => {
            const left = head.offsetLeft;
            const right = left + head.offsetWidth;
            const top = head.offsetTop;
            const bottom = top + head.offsetHeight;
            // Recuo pequeno para a cor da barra não vazar pelos cantos.
            const isFirstRow = top < 4;
            const inset = isFirstRow ? 12 : 1;
            add(
                svg,
                "sketch-bar",
                `M${left + 1} ${bottom}V${top + inset}Q${left + 1} ${top + 1} ${left + inset} ${top + 1}` +
                    `H${right - inset}Q${right - 1} ${top + 1} ${right - 1} ${top + inset}V${bottom}Z`,
            );
        });
        heads.forEach((head) => {
            const left = head.offsetLeft;
            const right = left + head.offsetWidth;
            const top = head.offsetTop;
            const bottom = top + head.offsetHeight;
            const pane = head.parentElement;
            add(svg, "sketch-rule", line(random, left, bottom, right, bottom));
            if (top > 4) add(svg, "sketch-rule", line(random, left, top, right, top));
            if (left > 4) add(svg, "sketch-rule", line(random, left, 0, left, pane.offsetTop + pane.offsetHeight));
        });

        const status = element.querySelector(".window-status");
        if (status) add(svg, "sketch-rule", line(random, 0, status.offsetTop, width, status.offsetTop));

        // Dois traços que quase coincidem, como quem passa a caneta duas vezes.
        add(svg, "sketch-pen", outline);
        add(svg, "sketch-pen sketch-pen--again", frame(random, width, height, 3));
    };

    document.querySelectorAll(".window").forEach((element, index) => {
        const svg = document.createElementNS(SVG, "svg");
        svg.setAttribute("class", "sketch");
        svg.setAttribute("aria-hidden", "true");
        element.prepend(svg);
        element.classList.add("is-sketched");
        const redraw = () => draw(element, svg, 7919 * (index + 3));
        redraw();
        if ("ResizeObserver" in window) new ResizeObserver(redraw).observe(element);
    });
})();

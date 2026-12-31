"use strict";

/* =========================================================
   PEÇAS 3D DA MARCA
   Símbolo, luz de estúdio, arquivos e caracteres. O filme de abertura
   (js/film-scene.js) e o palco do site (js/stage.js) montam cenas com elas.
========================================================= */
(() => {
const solids = new Map();

window.createBrandKit = (canvas, { alpha = false, antialias = false } = {}) => {
    const T3 = window.THREE;
    const UNIT = 1 / 500;
    const CENTER = { x: 1074.5, y: 734 };
    const small = Math.min(innerWidth, innerHeight) < 600;

    /* ---------- Ferramentas ---------- */
    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const mix = (a, b, k) => a + (b - a) * k;
    const step = (a, b, x) => {
        const k = clamp((x - a) / (b - a));
        return k * k * k * (k * (k * 6 - 15) + 10);
    };
    const out = (k) => 1 - Math.pow(1 - clamp(k), 4);
    let state = 7;
    const random = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    const between = (a, b) => a + (b - a) * random();

    const renderer = new T3.WebGLRenderer({ canvas, alpha, antialias, powerPreference: "high-performance" });
    renderer.toneMapping = T3.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.debug.checkShaderErrors = false;
    renderer.setClearColor(0x00030e, alpha ? 0 : 1);
    const scene = new T3.Scene();
    const camera = new T3.PerspectiveCamera(32, 1, 0.05, 80);

    /* ---------- Estúdio: faixas de luz que o metal e o vidro refletem ---------- */
    const studio = new T3.Scene();
    const strip = (w, h, x, y, z, color, power) => {
        const light = new T3.Mesh(
            new T3.PlaneGeometry(w, h),
            new T3.MeshBasicMaterial({ color: new T3.Color(color).multiplyScalar(power), side: T3.DoubleSide }),
        );
        light.position.set(x, y, z);
        light.lookAt(0, 0, 0);
        studio.add(light);
    };
    studio.add(new T3.Mesh(new T3.SphereGeometry(30, 24, 16), new T3.MeshBasicMaterial({ color: 0x050d22, side: T3.BackSide })));
    strip(9, 3, 0, 11, 5, "#dfe9ff", 9);
    strip(2, 13, -11, 1, 5, "#ffffff", 7);
    strip(1.2, 12, 11, 2, 3, "#6ba4ff", 10);
    strip(7, 1, 3, -10, 6, "#0057fb", 8);
    strip(16, 7, 0, 7, 14, "#dbe6ff", 1.5);
    strip(12, 4, -3, -6, 14, "#7fa6ff", 0.5);
    strip(6, 9, 5, 2, -13, "#0057fb", 5);
    const pmrem = new T3.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.02).texture;
    pmrem.dispose();

    const key = new T3.DirectionalLight(0xffffff, 1.6);
    key.position.set(-3, 5, 6);
    const spark = new T3.PointLight(0x2f9bff, 0, 9, 1.6);
    spark.position.set(-0.05, 0, 0.5);
    scene.add(key, spark);

    /* ---------- Formas ---------- */
    const loader = new T3.SVGLoader();
    const shapesOf = (d, cx = CENTER.x, cy = CENTER.y, detail = 10) => {
        const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${d}"/></svg>`);
        const place = (points) => {
            const flat = points.map(({ x, y }) => new T3.Vector2((x - cx) * UNIT, (cy - y) * UNIT));
            return flat.filter((p, i) => i === 0 || p.distanceTo(flat[i - 1]) > 0.0015);
        };
        return paths.flatMap((path) => path.toShapes()).map((shape) => {
            const flipped = new T3.Shape(place(shape.getPoints(detail)));
            flipped.holes = shape.holes.map((hole) => new T3.Path(place(hole.getPoints(detail))));
            return flipped;
        });
    };
    const extrude = (shapes, depth, bevel, rounds = small ? 3 : 5) => {
        const geometry = new T3.ExtrudeGeometry(shapes, {
            depth: depth - bevel * 2,
            bevelEnabled: bevel > 0,
            bevelSize: bevel,
            bevelOffset: -bevel,
            bevelThickness: bevel,
            bevelSegments: rounds,
            curveSegments: 4,
        });
        geometry.translate(0, 0, -depth / 2 + bevel);
        const smooth = bevel ? T3.toCreasedNormals(geometry, 0.7) : geometry;
        const { position, uv, normal } = smooth.attributes;
        // As faces da frente e do fundo são planas: o chanfro não pode puxar a luz delas.
        for (let i = 0; i < position.count; i += 3) {
            const z = position.getZ(i);
            const flat = Math.abs(Math.abs(z) - depth / 2) < 1e-4 && [1, 2].every((n) => Math.abs(position.getZ(i + n) - z) < 1e-5);
            if (flat) [0, 1, 2].forEach((n) => normal.setXYZ(i + n, 0, 0, Math.sign(z)));
        }
        for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / 5 + 0.5, position.getY(i) / 5 + 0.5);
        return smooth;
    };
    const solid = (d, depth, bevel) => {
        // O filme e o site usam as mesmas peças: calcular uma vez basta.
        const name = `${depth}|${bevel}|${d}`;
        if (!solids.has(name)) solids.set(name, extrude(shapesOf(d), depth, bevel));
        return solids.get(name);
    };

    /* Os degradês vêm dos mesmos <linearGradient> da logo em SVG. */
    const gradientMap = (id, overlay) => {
        const size = 1024;
        const board = Object.assign(document.createElement("canvas"), { width: size, height: size });
        const pen = board.getContext("2d");
        const px = (x) => (((x - CENTER.x) * UNIT) / 5 + 0.5) * size;
        const py = (y) => (((y - CENTER.y) * UNIT) / 5 + 0.5) * size;
        const paint = (node) => {
            const at = (name) => Number(node.getAttribute(name));
            const fill = pen.createLinearGradient(px(at("x1")), py(at("y1")), px(at("x2")), py(at("y2")));
            node.querySelectorAll("stop").forEach((stop) => {
                const tone = new T3.Color(stop.getAttribute("stop-color"));
                const [red, green, blueTone] = [16, 8, 0].map((shift) => (tone.getHex() >> shift) & 255);
                fill.addColorStop(Number(stop.getAttribute("offset")), `rgba(${red}, ${green}, ${blueTone}, ${stop.getAttribute("stop-opacity") ?? 1})`);
            });
            pen.fillStyle = fill;
            pen.fillRect(0, 0, size, size);
        };
        paint(document.getElementById(id));
        if (overlay) {
            // A base da peça prata tem um segundo degradê, recortado como no SVG.
            pen.beginPath();
            [[533, 1010], [1000, 1010], [1400, 1427], [533, 1427]].forEach(([x, y]) => pen.lineTo(px(x), py(y)));
            pen.clip();
            paint(document.getElementById(overlay));
        }
        const texture = new T3.CanvasTexture(board);
        texture.colorSpace = T3.SRGBColorSpace;
        return texture;
    };

    const NOISE = `
        float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
        float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

    // Numa quina muito fina a conta da luz pode estourar e virar um ponto verde aceso: ali fica a cor lisa.
    const SAFE = `vec3 lit=gl_FragColor.rgb;
        if(!(min(lit.r,min(lit.g,lit.b))>=0.&&max(lit.r,max(lit.g,lit.b))<60.))gl_FragColor.rgb=clamp(diffuseColor.rgb,0.,1.)*.4;`;

    /* Material que nasce numa frente de luz, na direção do corte da peça. */
    const forming = (options, axis, range) => {
        const material = new T3.MeshPhysicalMaterial({ side: T3.DoubleSide, ...options });
        const uniforms = {
            uReveal: { value: 0 },
            uAxis: { value: new T3.Vector2(...axis) },
            uRange: { value: new T3.Vector2(...range) },
            uEdge: { value: new T3.Color("#1c8dff") },
            uFlat: { value: 0 },
        };
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace("#include <common>", "#include <common>\nvarying vec3 vSolid;")
                .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSolid = position;");
            shader.fragmentShader = shader.fragmentShader
                .replace(
                    "#include <common>",
                    `#include <common>\nvarying vec3 vSolid;uniform float uReveal,uFlat;uniform vec2 uAxis,uRange;uniform vec3 uEdge;${NOISE}`,
                )
                .replace(
                    "#include <clipping_planes_fragment>",
                    `#include <clipping_planes_fragment>
                    float along=(dot(vSolid.xy,uAxis)-uRange.x)/(uRange.y-uRange.x);
                    float front=uReveal*1.5-.12-along-(vnoise(vSolid*9.)*.2+vnoise(vSolid*34.)*.07);
                    if(front<0.)discard;`,
                )
                .replace(
                    "#include <emissivemap_fragment>",
                    `#include <emissivemap_fragment>
                    if(uReveal<1.)totalEmissiveRadiance+=uEdge*(6.*exp(-front*46.)+.7*exp(-front*9.));`,
                )
                .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${SAFE}\ngl_FragColor.rgb=mix(gl_FragColor.rgb,diffuseColor.rgb,uFlat);`);
        };
        material.uniformsOfFilm = uniforms;
        return material;
    };

    const dOf = (id) => document.getElementById(id).getAttribute("d");
    const logo = new T3.Group();
    const blue = new T3.Mesh(
        solid(dOf("p-azul"), 0.36, 0.035),
        forming({ map: gradientMap("az"), metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1 }, [0.743, 0.669], [-1.25, 1.35]),
    );
    const silver = new T3.Mesh(
        solid(dOf("p-prata"), 0.36, 0.035),
        forming({ map: gradientMap("pr", "pb"), metalness: 0.82, roughness: 0.24, clearcoat: 0.15, envMapIntensity: 1.5 }, [-0.4, 0.92], [-1.5, 0.8]),
    );
    logo.add(blue, silver);

    /* Circuitos: a energia corre dos nós para dentro do símbolo. */
    const flow = { uFlow: { value: 0 }, uTime: { value: 0 }, uPower: { value: 1 }, uFlat: { value: 0 } };
    const circuitMaterial = new T3.ShaderMaterial({
        uniforms: flow,
        vertexShader: "varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 vP;varying vec3 vN;uniform float uFlow,uTime,uPower,uFlat;
            void main(){
                float x=(vP.x+.54)/.72;
                float front=uFlow*1.25-x;
                if(front<0.)discard;
                vec3 base=mix(vec3(.0,.62,.96),vec3(.0,.09,.9),smoothstep(.45,1.05,x));
                float pulse=pow(.5+.5*sin(x*7.-uTime*5.),12.);
                vec3 c=mix(base*(.55+.5*abs(vN.z)),base,uFlat)+vec3(.1,.75,1.)*(pulse*1.1*uPower+5.*exp(-front*22.)*step(uFlow,.99));
                gl_FragColor=vec4(c,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    });
    const circuits = [0, 1, 2].map((i) => new T3.Mesh(solid(dOf(`p-linha-${i}`), 0.1, 0.012), circuitMaterial));
    logo.add(...circuits);

    const OFFSET = { blue: new T3.Vector3(-0.42, -0.378, 0.1), silver: new T3.Vector3(0.42, -0.305, -0.1) };
    /* ---------- Arquivos: pedido, planilha, conversa, gráfico, nota e agenda ---------- */
    const draw = (kind) => {
        const board = Object.assign(document.createElement("canvas"), { width: 320, height: 400 });
        const pen = board.getContext("2d");
        const box = (x, y, w, h, color, r = 6) => {
            pen.fillStyle = color;
            pen.beginPath();
            pen.roundRect(x, y, w, h, r);
            pen.fill();
        };
        const ink = "#33456d";
        const soft = "#22315a";
        const hi = "#4c8dff";
        box(0, 0, 320, 400, "#101f45", 0);
        box(0, 0, 320, 52, "#182a59", 0);
        box(22, 20, 96, 12, "#8fa4cf");
        if (kind === 0) {
            for (let i = 0; i < 6; i += 1) {
                box(24, 84 + i * 40, 26, 22, i % 3 ? soft : hi);
                box(64, 90 + i * 40, 90 + ((i * 47) % 70), 10, ink);
                box(258, 90 + i * 40, 38, 10, "#6f86b8");
            }
            box(24, 338, 272, 36, "#0057fb");
        } else if (kind === 1) {
            for (let r = 0; r < 9; r += 1) for (let c = 0; c < 4; c += 1) box(22 + c * 70, 76 + r * 34, 64, 28, (r * 4 + c * 7) % 11 === 3 ? "#0b4fc9" : r ? soft : ink, 3);
        } else if (kind === 2) {
            [[22, 80, 190, 54, soft], [108, 150, 190, 74, "#0b4fc9"], [22, 240, 150, 46, soft], [148, 302, 150, 54, "#0b4fc9"]].forEach(([x, y, w, h, c]) => {
                box(x, y, w, h, c, 16);
                box(x + 18, y + 18, w - 60, 9, "#a9bbe2");
                if (h > 50) box(x + 18, y + 34, w - 90, 9, "#7f95c6");
            });
        } else if (kind === 3) {
            [90, 150, 118, 200, 176, 250].forEach((h, i) => box(28 + i * 46, 360 - h, 32, h, i === 5 ? "#00b4ff" : i % 2 ? "#0b4fc9" : ink, 4));
            box(22, 366, 276, 3, "#6f86b8", 0);
        } else if (kind === 4) {
            for (let i = 0; i < 9; i += 1) box(24, 80 + i * 24, 120 + ((i * 61) % 150), 9, ink);
            for (let i = 0; i < 34; i += 1) box(26 + i * 8, 316, i % 3 ? 3 : 5, 56, "#9fb2dc", 0);
        } else {
            for (let r = 0; r < 6; r += 1) for (let c = 0; c < 6; c += 1) box(22 + c * 47, 78 + r * 50, 40, 42, (r * 6 + c) % 9 === 4 ? hi : soft);
        }
        const texture = new T3.CanvasTexture(board);
        texture.colorSpace = T3.SRGBColorSpace;
        texture.anisotropy = 4;
        return texture;
    };
    const corner = 0.045;
    const cardShape = new T3.Shape();
    cardShape.moveTo(-0.4 + corner, -0.5).lineTo(0.4 - corner, -0.5).quadraticCurveTo(0.4, -0.5, 0.4, -0.5 + corner)
        .lineTo(0.4, 0.5 - corner).quadraticCurveTo(0.4, 0.5, 0.4 - corner, 0.5)
        .lineTo(-0.4 + corner, 0.5).quadraticCurveTo(-0.4, 0.5, -0.4, 0.5 - corner)
        .lineTo(-0.4, -0.5 + corner).quadraticCurveTo(-0.4, -0.5, -0.4 + corner, -0.5);
    const cardGeometry = new T3.ExtrudeGeometry(cardShape, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 5 });
    {
        const { position, uv } = cardGeometry.attributes;
        for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / 0.82 + 0.5, position.getY(i) / 1.02 + 0.5);
    }
    const makeDecks = (count) => Array.from({ length: 6 }, (_, kind) => {
        const map = draw(kind);
        const mesh = new T3.InstancedMesh(cardGeometry, new T3.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.1, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.55 }), count);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    });
    const glyphs = "{}<>;=()01/+[]*#";
    const sheet = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
    {
        const pen = sheet.getContext("2d");
        pen.fillStyle = "#fff";
        pen.font = '600 46px "Cascadia Code", monospace';
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        [...glyphs].forEach((glyph, i) => pen.fillText(glyph, (i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 33));
    }

    const glyphTexture = () => new T3.CanvasTexture(sheet);

    return {
        T3, UNIT, CENTER, OFFSET, NOISE, SAFE, small,
        clamp, mix, step, out, random, between,
        renderer, scene, camera, spark,
        shapesOf, extrude, solid, forming,
        logo, blue, silver, circuits, flow,
        makeDecks, glyphTexture,
    };
};
})();

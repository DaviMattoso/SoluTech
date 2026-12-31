"use strict";

/* =========================================================
   FILME DA MARCA, CENA 3D
   Um plano só, sem cortes: arquivos soltos, a corrente que os puxa, o símbolo
   que nasce dela, o encaixe, a operação em ordem e a assinatura.
   Tudo é função do tempo: render(t) desenha sempre o mesmo quadro para o mesmo t.
========================================================= */
window.createFilmScene = (canvas, { wordmark }) => {
    const T3 = window.THREE;
    const UNIT = 1 / 500;
    const CENTER = { x: 1074.5, y: 734 };
    const HIT = 6.7;
    const END = 15.6;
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

    const renderer = new T3.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    renderer.toneMapping = T3.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.debug.checkShaderErrors = false;
    renderer.setClearColor(0x00030e, 1);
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
    const shapesOf = (d, cx = CENTER.x, cy = CENTER.y) => {
        const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${d}"/></svg>`);
        const place = (points) => {
            const flat = points.map(({ x, y }) => new T3.Vector2((x - cx) * UNIT, (cy - y) * UNIT));
            return flat.filter((p, i) => i === 0 || p.distanceTo(flat[i - 1]) > 0.0015);
        };
        return paths.flatMap((path) => path.toShapes()).map((shape) => {
            const flipped = new T3.Shape(place(shape.getPoints(10)));
            flipped.holes = shape.holes.map((hole) => new T3.Path(place(hole.getPoints(10))));
            return flipped;
        });
    };
    const solid = (d, depth, bevel) => {
        const geometry = new T3.ExtrudeGeometry(shapesOf(d), {
            depth: depth - bevel * 2,
            bevelEnabled: bevel > 0,
            bevelSize: bevel,
            bevelOffset: -bevel,
            bevelThickness: bevel,
            bevelSegments: small ? 3 : 5,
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
                .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,diffuseColor.rgb,uFlat);");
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
            }`,
    });
    const circuits = [0, 1, 2].map((i) => new T3.Mesh(solid(dOf(`p-linha-${i}`), 0.1, 0.012), circuitMaterial));
    logo.add(...circuits);

    /* Nome e slogan */
    const nameGroup = new T3.Group();
    const range = [-2.05, 2.05];
    const nameMap = (from, to) => {
        const board = Object.assign(document.createElement("canvas"), { width: 512, height: 4 });
        const pen = board.getContext("2d");
        const fill = pen.createLinearGradient(256, 0, 466, 0);
        fill.addColorStop(0, from);
        fill.addColorStop(1, to);
        pen.fillStyle = fill;
        pen.fillRect(0, 0, 512, 4);
        const texture = new T3.CanvasTexture(board);
        texture.colorSpace = T3.SRGBColorSpace;
        return texture;
    };
    const silverMap = nameMap("#dfe4ee", "#dfe4ee");
    const techMap = nameMap("#0057fb", "#00b9ff");
    const solu = new T3.Mesh(solid(wordmark.solu, 0.13, 0.012), forming({ map: silverMap, emissiveMap: silverMap, metalness: 0.7, roughness: 0.26, clearcoat: 0.1, emissive: 0xffffff, emissiveIntensity: 0.2 }, [1, 0], range));
    const tech = new T3.Mesh(solid(wordmark.tech, 0.13, 0.012), forming({ map: techMap, emissiveMap: techMap, metalness: 0.2, roughness: 0.3, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0.55 }, [1, 0], range));
    const slogan = new T3.Mesh(solid(`${wordmark.slogan} ${wordmark.rules}`, 0.01, 0), new T3.MeshBasicMaterial({ color: 0xd5deee, transparent: true, opacity: 0 }));
    nameGroup.add(solu, tech, slogan);
    logo.add(nameGroup);
    scene.add(logo);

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
    const COLS = 16;
    const ROWS = 8;
    const PER = Math.ceil((COLS * ROWS) / 6);
    const decks = Array.from({ length: 6 }, (_, kind) => {
        const map = draw(kind);
        const mesh = new T3.InstancedMesh(cardGeometry, new T3.MeshPhysicalMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.1, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.55 }), PER);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    });
    const cards = Array.from({ length: PER * 6 }, (_, i) => {
        const slot = (i * 37) % (COLS * ROWS);
        const angle = between(0, Math.PI * 2);
        const reach = between(1.1, 5.6);
        const col = (slot % COLS) - (COLS - 1) / 2;
        const row = Math.floor(slot / COLS) - (ROWS - 1) / 2;
        return {
            mesh: decks[i % 6],
            index: Math.floor(i / 6),
            from: new T3.Vector3(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.72, between(-9, 9)),
            turn: new T3.Vector3(between(-1.2, 1.2), between(-1.5, 1.5), between(-0.9, 0.9)),
            spin: new T3.Vector3(between(-0.35, 0.35), between(-0.4, 0.4), between(-0.25, 0.25)),
            size: between(0.5, 0.95),
            pull: between(0, 1.5),
            slot: new T3.Vector3(col * 0.98, row * 1.2, -3.4 + col * col * 0.035),
            face: -col * 0.045,
            wait: Math.hypot(col, row * 1.2) * 0.085,
        };
    });
    const dummy = new T3.Object3D();
    const spin = new T3.Vector3(0, 0, 1);
    const moveCards = (t) => {
        cards.forEach((card) => {
            const gone = step(HIT + 4.7, HIT + 6.1, t);
            const pull = clamp((t - 2.5 - card.pull) / 1.75);
            const sent = out((t - HIT - 2.35 - card.wait) / 1.35);
            if (sent <= 0) {
                const k = pull * pull * (2.2 - 1.2 * pull);
                dummy.position.copy(card.from);
                dummy.position.y += Math.sin(t * 0.5 + card.pull * 9) * 0.1;
                dummy.position.multiplyScalar(1 - k).applyAxisAngle(spin, k * k * 3.6);
                dummy.rotation.set(card.turn.x + card.spin.x * t + k * 3, card.turn.y + card.spin.y * t + k * 2, card.turn.z + card.spin.z * t + k * 3.6);
                dummy.scale.setScalar(pull >= 1 ? 0 : card.size * (1 - k * 0.93));
            } else {
                dummy.position.copy(card.slot).multiplyScalar(mix(0.04, 1, sent));
                dummy.position.z = mix(-0.4, card.slot.z, sent) - gone * 5;
                dummy.position.y += Math.sin(sent * Math.PI) * 0.35 + Math.sin(t * 0.8 + card.slot.x) * 0.03;
                dummy.rotation.set((1 - sent) * card.turn.x * 2, card.face + (1 - sent) * card.turn.y * 2, (1 - sent) * card.turn.z * 2);
                dummy.scale.setScalar(sent * 0.94 * (1 - step(card.wait * 0.5, card.wait * 0.5 + 0.55, gone)));
            }
            dummy.updateMatrix();
            card.mesh.setMatrixAt(card.index, dummy.matrix);
        });
        const lit = mix(0.5, 0.26, step(HIT, HIT + 3, t));
        decks.forEach((deck) => {
            deck.instanceMatrix.needsUpdate = true;
            deck.material.emissiveIntensity = lit;
        });
    };

    /* ---------- Código em partículas: vira as peças e salta no encaixe ---------- */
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
    const COUNT = small ? 7000 : 15000;
    const OFFSET = { blue: new T3.Vector3(-0.42, -0.378, 0.1), silver: new T3.Vector3(0.42, -0.305, -0.1) };
    const dust = new T3.BufferGeometry();
    {
        const from = new Float32Array(COUNT * 3);
        const to = new Float32Array(COUNT * 3);
        const burst = new Float32Array(COUNT * 3);
        const seed = new Float32Array(COUNT * 4);
        const samplers = [blue, silver].map((mesh) => new T3.MeshSurfaceSampler(mesh).setRandomGenerator(random).build());
        const point = new T3.Vector3();
        for (let i = 0; i < COUNT; i += 1) {
            const side = random() < 0.56 ? 0 : 1;
            samplers[side].sample(point);
            const material = [blue, silver][side].material.uniformsOfFilm;
            const along = (point.x * material.uAxis.value.x + point.y * material.uAxis.value.y - material.uRange.value.x) / (material.uRange.value.y - material.uRange.value.x);
            const angle = between(0, Math.PI * 2);
            const reach = Math.pow(random(), 0.6) * 7 + 0.8;
            from.set([Math.cos(angle) * reach, Math.sin(angle) * reach * 0.7, between(-8, 9)], i * 3);
            burst.set([between(-1, 1), between(-1, 1), between(-0.8, 1)], i * 3);
            seed.set([random(), clamp(along), Math.floor(random() * 16), side], i * 4);
            point.add(side ? OFFSET.silver : OFFSET.blue);
            to.set([point.x, point.y, point.z], i * 3);
        }
        dust.setAttribute("position", new T3.BufferAttribute(from, 3));
        dust.setAttribute("aTo", new T3.BufferAttribute(to, 3));
        dust.setAttribute("aBurst", new T3.BufferAttribute(burst, 3));
        dust.setAttribute("aSeed", new T3.BufferAttribute(seed, 4));
    }
    const dustUniforms = { uTime: { value: 0 }, uScale: { value: 1 }, uSheet: { value: new T3.CanvasTexture(sheet) }, uFade: { value: 1 } };
    const particles = new T3.Points(
        dust,
        new T3.ShaderMaterial({
            uniforms: dustUniforms,
            transparent: true,
            depthWrite: false,
            blending: T3.AdditiveBlending,
            vertexShader: `attribute vec3 aTo,aBurst;attribute vec4 aSeed;uniform float uTime,uScale,uFade;varying vec3 vC;varying float vA;varying float vG;varying float vNear;
                void main(){
                    float s=aSeed.x,t=uTime;
                    float land=4.05+aSeed.y*1.7+s*.25;
                    float k=clamp((t-land+1.9)/1.9,0.,1.);
                    k=k*k*(3.-2.*k);
                    vec3 p=position;
                    p.xy+=vec2(sin(t*.5+s*40.),cos(t*.43+s*31.))*.12;
                    vec3 q=mix(p,aTo,k);
                    float a=(1.-k)*k*7.;
                    float c=cos(a),d=sin(a);
                    q.xy=mat2(c,d,-d,c)*q.xy;
                    q.z+=sin(k*3.14159)*(s-.35)*1.4;
                    float hit=t-${HIT.toFixed(2)};
                    float alpha=.16+.84*smoothstep(0.,.5,k);
                    float settled=smoothstep(land,land+.35,t);
                    alpha*=1.-settled;
                    float size=mix(.055,.034,k);
                    if(hit>0.){
                        float e=1.-exp(-hit*2.1);
                        q=vec3(aTo.xy*.55,0.)+normalize(vec3(aTo.xy*.6+aBurst.xy,aBurst.z*.9))*e*(1.2+s*6.);
                        q.y-=hit*hit*.02;
                        alpha=exp(-hit*(.55+s*1.1))*step(.35,s)*smoothstep(.05,.4,e)*.8;
                        size=.05*(.6+s);
                    }
                    vec4 v=modelViewMatrix*vec4(q,1.);
                    gl_Position=projectionMatrix*v;
                    float dist=-v.z;
                    gl_PointSize=clamp(size*uScale/dist,1.,64.);
                    vNear=smoothstep(.4,1.6,dist);
                    vA=alpha*uFade*vNear*smoothstep(0.,1.2,t);
                    vG=aSeed.z;
                    vC=aSeed.w>.5?mix(vec3(.45,.6,.95),vec3(.85,.92,1.),s):mix(vec3(.0,.22,1.),vec3(.05,.62,1.),s);
                }`,
            fragmentShader: `uniform sampler2D uSheet;varying vec3 vC;varying float vA;varying float vG;
                void main(){
                    vec2 cell=vec2(mod(vG,4.),floor(vG/4.));
                    vec2 uv=(cell+gl_PointCoord)/4.;
                    float g=texture2D(uSheet,vec2(uv.x,1.-uv.y)).a;
                    float a=g*vA;
                    if(a<.01)discard;
                    gl_FragColor=vec4(vC*1.7,a);
                }`,
        }),
    );
    particles.frustumCulled = false;
    scene.add(particles);

    /* ---------- Fundo e onda do encaixe ---------- */
    const skyUniforms = { uTime: { value: 0 }, uPower: { value: 1 } };
    const sky = new T3.Mesh(
        new T3.SphereGeometry(40, 32, 20),
        new T3.ShaderMaterial({
            uniforms: skyUniforms,
            side: T3.BackSide,
            depthWrite: false,
            vertexShader: "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader: `varying vec3 vP;uniform float uTime,uPower;${NOISE}
                void main(){
                    vec3 p=vP*2.2+vec3(0.,uTime*.02,0.);
                    float n=vnoise(p)*.55+vnoise(p*2.3+4.)*.3+vnoise(p*5.1)*.15;
                    float c=smoothstep(.42,.86,n);
                    vec3 color=vec3(.0002,.0010,.0044)+uPower*(vec3(.0006,.005,.03)*c+vec3(.0,.002,.012)*pow(max(0.,-vP.z),6.));
                    gl_FragColor=vec4(color,1.);
                }`,
        }),
    );
    scene.add(sky);
    const waveUniforms = { uK: { value: 0 } };
    const wave = new T3.Mesh(
        new T3.PlaneGeometry(14, 14),
        new T3.ShaderMaterial({
            uniforms: waveUniforms,
            transparent: true,
            depthWrite: false,
            blending: T3.AdditiveBlending,
            side: T3.DoubleSide,
            vertexShader: "varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader: `varying vec2 vU;uniform float uK;
                void main(){float r=length(vU);float d=r-uK*.95;
                    float ring=exp(-d*d*mix(5000.,700.,uK))+.3*exp(-max(0.,-d)*16.)*step(d,0.);
                    gl_FragColor=vec4(vec3(.05,.42,1.)*ring*pow(1.-uK,2.2)*2.4,1.);}`,
        }),
    );
    wave.position.z = -0.25;
    scene.add(wave);

    /* ---------- Câmera: um único movimento ---------- */
    // tempo, posição, alvo, inclinação, quanto a tela estreita afasta a câmera
    const path = [
        [0, 0.9, -0.5, 13.5, 0, 0, 0, -0.1, 0.3],
        [2.4, -0.9, 0.25, 9.4, 0, 0, 0, 0.05, 0.5],
        [4.6, -3.7, 1.0, 5.4, -0.05, -0.1, 0, 0.12, 0.75],
        [6.1, -1.9, 0.3, 5.7, 0, -0.1, 0, 0.03, 0.85],
        [7.1, -0.5, -0.25, 5.9, 0, 0, 0, -0.02, 0.85],
        [8.5, 1.7, 0.75, 3.0, 0.12, 0.28, 0, -0.1, 0.5],
        [9.6, 2.9, -0.5, 5.0, 0.05, 0, 0, -0.04, 0.8],
        [11.2, 1.1, 0.1, 9.6, 0, -0.1, 0, 0, 0.9],
        [12.9, 0.12, -0.3, 10.2, 0, -0.42, 0, 0, 1],
        [14.4, 0, -0.45, 9.8, 0, -0.45, 0, 0, 1],
        [30, 0, -0.45, 9.8, 0, -0.45, 0, 0, 1],
    ];
    const pose = (t) => {
        let i = 0;
        while (i < path.length - 2 && t > path[i + 1][0]) i += 1;
        const [a, b] = [path[i], path[i + 1]];
        const before = path[i - 1] ?? a;
        const after = path[i + 2] ?? b;
        const h = b[0] - a[0];
        const k = clamp((t - a[0]) / h);
        const slope = (p, q, n) => (q[0] === p[0] ? 0 : (q[n] - p[n]) / (q[0] - p[0]));
        return Array.from({ length: 8 }, (_, n) => {
            const c = n + 1;
            const still = i >= path.length - 2;
            const ma = still || i === 0 ? 0 : slope(before, b, c) * h;
            const mb = still || i === path.length - 3 ? 0 : slope(a, after, c) * h;
            const k2 = k * k;
            const k3 = k2 * k;
            return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * mb;
        });
    };
    let narrow = 1;
    const target = new T3.Vector3();
    const moveCamera = (t) => {
        const [x, y, z, lx, ly, lz, roll, reach] = pose(t);
        const far = Math.pow(narrow, reach);
        target.set(lx, ly, lz);
        camera.position.set(x, y, z).sub(target).multiplyScalar(far).add(target);
        const shake = t > HIT ? Math.exp(-(t - HIT) * 6) * 0.05 : 0;
        camera.position.x += Math.sin(t * 71) * shake;
        camera.position.y += Math.sin(t * 93) * shake;
        camera.up.set(Math.sin(roll), Math.cos(roll), 0);
        camera.lookAt(target);
        camera.updateMatrixWorld();
    };

    /* ---------- Lente ---------- */
    const composer = new T3.EffectComposer(renderer, new T3.WebGLRenderTarget(1, 1, { type: T3.HalfFloatType, samples: small ? 2 : 4 }));
    const bloom = new T3.UnrealBloomPass(new T3.Vector2(256, 256), 0.42, 0.6, 0.9);
    const lens = new T3.ShaderPass({
        uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uClean: { value: 0 } },
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `uniform sampler2D tDiffuse;uniform float uBlur,uFlash,uTime,uAspect,uClean;varying vec2 vUv;
            float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
            void main(){
                vec2 c=vUv-.5;float r=length(c*vec2(uAspect,1.)/max(uAspect,1.));
                float n=h(gl_FragCoord.xy+fract(uTime)*91.);
                vec3 sum=vec3(0.);
                for(int i=0;i<10;i++){
                    float k=(float(i)+n)/10.;
                    vec2 q=.5+c*(1.-k*uBlur*r);
                    vec2 ca=c*r*(.006+uBlur*.02)*(1.-uClean);
                    sum+=vec3(texture2D(tDiffuse,q+ca).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-ca).b);
                }
                vec3 col=sum/10.;
                col*=mix(1.-smoothstep(.3,.95,r)*.6,1.,uClean);
                col+=vec3(.16,.5,1.)*uFlash*exp(-r*5.);
                col+=(n-.5)*.018*(1.-uClean);
                gl_FragColor=vec4(col,1.);
            }`,
    });
    composer.addPass(new T3.RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new T3.OutputPass());
    composer.addPass(lens);

    let ratio = Math.min(devicePixelRatio, small ? 1.75 : 1.5);
    const resize = () => {
        const width = canvas.clientWidth || innerWidth;
        const height = canvas.clientHeight || innerHeight;
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        composer.setPixelRatio(ratio);
        composer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        narrow = Math.max(1, 1.12 / camera.aspect);
        lens.uniforms.uAspect.value = camera.aspect;
        dustUniforms.uScale.value = (height * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    };

    /* No fim o símbolo voa até o lugar exato do símbolo da home. */
    const land = new T3.Vector3();
    let landScale = 1;
    const aim = (box) => {
        const distance = 9.8 * Math.pow(narrow, 1);
        const perPixel = (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / (canvas.clientHeight || innerHeight);
        landScale = (box.height * perPixel) / (1386 * UNIT);
        land.set((box.left + box.width / 2 - innerWidth / 2) * perPixel, -0.45 - (box.top + box.height / 2 - innerHeight / 2) * perPixel, 0);
    };

    const render = (t) => {
        moveCamera(t);
        moveCards(t);

        const lock = step(5.7, HIT, t);
        const drive = lock * lock;
        blue.position.copy(OFFSET.blue).multiplyScalar(1 - drive);
        silver.position.copy(OFFSET.silver).multiplyScalar(1 - drive);
        const kick = t > HIT ? Math.exp(-(t - HIT) * 5) : 0;
        blue.material.uniformsOfFilm.uReveal.value = clamp((t - 3.95) / 1.9);
        silver.material.uniformsOfFilm.uReveal.value = clamp((t - 4.15) / 1.9);
        blue.visible = t > 3.9;
        silver.visible = t > 4.1;

        flow.uFlow.value = clamp((t - HIT + 0.1) / 0.9);
        flow.uTime.value = t;
        circuits.forEach((line) => (line.visible = flow.uFlow.value > 0));
        const leave = step(14.55, END, t);
        flow.uPower.value = 1 - leave;
        // Na assinatura a cor já é quase a da logo; no pouso, é exatamente a dela.
        const flat = 0.6 * step(11.4, 13.2, t) + 0.4 * step(14.8, 15.4, t);
        flow.uFlat.value = flat;
        blue.material.uniformsOfFilm.uFlat.value = flat;
        silver.material.uniformsOfFilm.uFlat.value = flat;
        spark.intensity = kick * 2.5 + 1.6 * step(HIT, HIT + 0.8, t) * (1 - leave);

        const written = clamp((t - 12) / 1.4);
        const erased = step(14.4, 14.9, t);
        solu.material.uniformsOfFilm.uReveal.value = written * (1 - erased);
        tech.material.uniformsOfFilm.uReveal.value = written * (1 - erased);
        nameGroup.visible = written > 0 && erased < 1;
        slogan.material.opacity = step(12.9, 13.5, t) * (1 - step(14.35, 14.6, t));
        slogan.position.y = (1 - out((t - 12.9) / 0.9)) * -0.08;

        logo.position.copy(land).multiplyScalar(leave);
        logo.scale.setScalar(mix(1, landScale, leave));
        logo.scale.z = mix(1, 0.06, leave) * mix(1, landScale, leave);

        scene.environmentRotation.set(0.2 * Math.sin(t * 0.7), 0.75 * Math.sin(t * 0.62 - 1.2), 0);
        dustUniforms.uTime.value = t;
        dustUniforms.uFade.value = 1 - step(13.8, 14.8, t);
        skyUniforms.uTime.value = t;
        skyUniforms.uPower.value = 1 - leave;
        waveUniforms.uK.value = clamp((t - HIT) / 1.3);
        wave.visible = t > HIT && t < HIT + 1.3;

        bloom.strength = 0.42 * (1 - leave * 0.9) + kick * 0.28;
        lens.uniforms.uBlur.value = 0.1 * step(2.6, 4.4, t) * (1 - step(4.8, 5.8, t)) + kick * 0.26 + 0.1 * step(14.4, 14.9, t) * (1 - step(15, 15.5, t));
        lens.uniforms.uFlash.value = kick * 0.4;
        lens.uniforms.uTime.value = t;
        lens.uniforms.uClean.value = leave;
        composer.render();
    };

    resize();
    return {
        END,
        aim,
        render,
        resize,
        ready: async () => {
            // Compila em paralelo, já para o destino certo: assim a página não trava esperando.
            renderer.setRenderTarget(composer.readBuffer);
            const compiled = renderer.compileAsync(scene, camera);
            renderer.setRenderTarget(null);
            await compiled;
            // Desenha um quadro de cada momento por trás da capa, para nada engasgar na estreia.
            for (const t of [5, HIT + 0.2, 10.5, 13, 0]) {
                render(t);
                await new Promise((resolve) => setTimeout(resolve));
            }
        },
        slower: () => {
            if (ratio <= 0.8) return;
            ratio = Math.max(0.8, ratio * 0.75);
            resize();
        },
        dispose: () => {
            scene.traverse((node) => {
                node.geometry?.dispose();
                if (!node.material) return;
                node.material.map?.dispose();
                node.material.dispose();
            });
            scene.environment.dispose();
            dustUniforms.uSheet.value.dispose();
            composer.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
};

"use strict";

/* =========================================================
   FILME DA MARCA, CENA 3D
   Onze planos, cada um com a própria lente, e o texto feito de matéria: as
   palavras têm corpo, recebem luz, passam entre os arquivos e são puxadas,
   cortadas e encaixadas junto com o símbolo.
   Tudo é função do tempo: render(t) desenha sempre o mesmo quadro para o mesmo t.
========================================================= */
window.createFilmScene = (canvas, { letters }) => {
    const {
        T3, UNIT, OFFSET, NOISE, SAFE, small,
        clamp, mix, step, out, random, between,
        renderer, scene, camera, spark,
        shapesOf, extrude, solid, forming,
        logo, blue, silver, circuits, flow,
        makeDecks, glyphTexture,
    } = window.createBrandKit(canvas);

    /* ---------- Roteiro: o segundo em que cada plano começa ---------- */
    const ORDERS = 0; //      "Pedidos": lente longa, colada nas letras
    const SHEETS = 2; //      "planilhas": do alto, olhando para baixo
    const CHATS = 3.3; //     "mensagens": do chão, em grande-angular
    const CORNERS = 4.6; //   "cada um num canto": plano aberto
    const VORTEX = 6.6; //    a câmera entra na corrente
    const BIRTH = 7.6; //     macro: a peça nasce
    const TENSION = 8.8; //   perfil: as duas peças se aproximam
    const FIT = 9.7; //       "Tudo encaixa": frontal, no impacto
    const HIT = 10.1;
    const ENERGY = 12; //     "na sua": gravado no metal
    const WALL = 13.3; //     "operação": os arquivos formam a palavra
    const SIGN = 15.6; //     assinatura
    const LEAVE = 17.95;
    const END = 19;
    const DUST_HIT = 6.7;
    const between01 = (a, b, t) => t >= a && t < b;

    // O nascimento e o encaixe têm um relógio próprio, contínuo de um plano para o outro.
    const clock = [[0, 0.9], [CORNERS, 2], [VORTEX, 3.3], [BIRTH, 4.65], [TENSION, 5.75], [FIT, 6.35], [HIT, DUST_HIT], [HIT + 20, DUST_HIT + 20]];
    const birthTime = (t) => {
        const i = clock.findIndex(([at], n) => n === clock.length - 1 || t < clock[n + 1][0]);
        const [a, b] = [clock[i], clock[Math.min(i + 1, clock.length - 1)]];
        return mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0] || 1)));
    };

    /* ---------- Palavras com corpo ---------- */
    // Frente clara, laterais no azul da marca, um facho que varre e um corte que se fecha.
    // A face carrega o assunto da palavra: linhas de pedido, células ou balões de conversa.
    const [PLAIN, ROWS_FACE, CELLS_FACE, CHAT_FACE] = [0, 1, 2, 3];
    const inkMaterial = (kind) => {
        const material = new T3.MeshPhysicalMaterial({ color: 0xffffff, side: T3.DoubleSide, metalness: 0.9, roughness: 0.48, envMapIntensity: 0.65 });
        const uniforms = {
            uGlow: { value: 0.2 },
            uBeam: { value: new T3.Vector3(0, 1, 0) },
            uCut: { value: new T3.Vector4(0, 0, 0, 0) },
            uSeam: { value: 0 },
            uKind: { value: kind },
            uTint: { value: new T3.Color(0.6, 0.72, 1) },
            uBody: { value: new T3.Color(1, 1, 1) },
        };
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = shader.vertexShader
                .replace("#include <common>", "#include <common>\nvarying vec3 vSolid,vPlace;varying float vFront;")
                .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSolid=position;vPlace=(modelMatrix*vec4(position,1.)).xyz;vFront=smoothstep(.75,.98,normal.z);");
            shader.fragmentShader = shader.fragmentShader
                .replace("#include <common>", `#include <common>\nvarying vec3 vSolid,vPlace;varying float vFront;uniform float uGlow,uSeam;uniform vec3 uBeam,uTint,uBody;uniform vec4 uCut;uniform float uKind;
                float ih(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}
                float bar(vec2 p,vec2 b){vec2 d=abs(p)-b;return 1.-smoothstep(-.02,.02,max(d.x,d.y));}
                float face(vec3 q){
                    if(uKind<.5)return 0.;
                    vec2 g=uKind<1.5?vec2(.42,.105):uKind<2.5?vec2(.19,.115):vec2(.46,.17);
                    vec2 p=q.xy/g;float row=floor(p.y);
                    if(uKind>2.5)p.x+=mod(row,2.)*.5;
                    vec2 c=vec2(floor(p.x),row),f=fract(p)-.5;float n=ih(c);
                    if(uKind<1.5)return bar(vec2(f.x+.5-(.2+n*.25),f.y),vec2(.2+n*.25,.2))*step(.12,n);
                    if(uKind<2.5)return max(1.-bar(f,vec2(.46,.43)),step(.86,n)*.9);
                    return bar(f,vec2(.26+n*.16,.3))*step(.2,n);
                }`)
                .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat seam=dot(vSolid.xy,uCut.xy)-uCut.z;if(seam*uCut.w<0.)discard;")
                .replace("#include <color_fragment>", "#include <color_fragment>\nfloat mark=face(vSolid)*vFront;diffuseColor.rgb=mix(vec3(.0,.05,.6),mix(vec3(.4,.48,.7),vec3(.86,.9,1.),smoothstep(-.6,.7,vSolid.y))*(1.-mark*.38)*uBody,vFront);")
                .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor*=mix(1.,.72,vFront);")
                .replace(
                    "#include <emissivemap_fragment>",
                    `#include <emissivemap_fragment>
                    float beam=(vPlace.x+vPlace.y*.35-uBeam.x)/uBeam.y;
                    totalEmissiveRadiance+=mix(vec3(.0,.03,.3),uTint*(1.-mark*.38),vFront)*(uGlow*.75+uBeam.z*exp(-beam*beam));
                    totalEmissiveRadiance+=vec3(.1,.55,1.)*uSeam*exp(-abs(seam)*16.);`,
                )
                .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${SAFE}`);
        };
        material.uniformsOfInk = uniforms;
        return material;
    };
    // Um em vale 2 unidades; o centro da palavra fica no meio da altura das minúsculas.
    const makeWord = (text, { depth = 0.5, bevel = 0.026, cut = null, kind = PLAIN } = {}) => {
        const { w, d } = letters.words[text];
        const material = inkMaterial(kind);
        const group = new T3.Group();
        const marks = d.map((path) => {
            const geometry = extrude(shapesOf(path, w / 2, -250, 7), depth, bevel, 2);
            const home = new T3.Vector3();
            if (!cut) {
                geometry.computeBoundingBox();
                geometry.boundingBox.getCenter(home).setZ(0);
                geometry.translate(-home.x, -home.y, 0);
            }
            const mesh = new T3.Mesh(geometry, material);
            mesh.position.copy(home);
            group.add(mesh);
            return { mesh, home, seed: random(), turn: new T3.Vector3(between(-1, 1), between(-1, 1), between(-1, 1)) };
        });
        group.visible = false;
        scene.add(group);
        const halves = [{ group, ink: material.uniformsOfInk }];
        if (cut) {
            // A mesma palavra, em duas metades separadas pelo corte de 42° da marca.
            const other = inkMaterial(kind);
            const twin = new T3.Group();
            twin.visible = false;
            marks.forEach(({ mesh }) => twin.add(new T3.Mesh(mesh.geometry, other)));
            scene.add(twin);
            halves.push({ group: twin, ink: other.uniformsOfInk });
            halves.forEach(({ ink }, i) => ink.uCut.value.set(-0.669, 0.743, cut.at, i ? -1 : 1));
        }
        return { group, marks, halves, width: (w / 1000) * 2, ink: material.uniformsOfInk };
    };
    const words = {
        orders: makeWord("Pedidos", { kind: ROWS_FACE }),
        sheets: makeWord("planilhas", { kind: CELLS_FACE }),
        chats: makeWord("mensagens", { kind: CHAT_FACE }),
        corners: ["cada", "um", "num", "canto"].map((text) => makeWord(text, { depth: 0.36 })),
        all: makeWord("Tudo", { depth: 0.42, cut: { at: 0 } }),
        fits: makeWord("encaixa", { depth: 0.42, cut: { at: 0 } }),
        yours: makeWord("na sua", { depth: 0.1, bevel: 0.012 }),
    };
    // Gravação azul no metal claro.
    words.yours.ink.uTint.value.setRGB(0, 0.2, 1);
    words.yours.ink.uBody.value.setRGB(0, 0.2, 0.95);
    const swarm = [words.orders, words.sheets, words.chats, ...words.corners];
    const everyWord = [...swarm, words.all, words.fits, words.yours];
    const settle = (word) => word.marks.forEach(({ mesh, home }) => {
        mesh.position.copy(home);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.setScalar(1);
    });

    /* ---------- Assinatura: nome e slogan ---------- */
    const nameGroup = new T3.Group();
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
    const nameRange = [-2.05, 2.05];
    const nameMaterials = [
        forming({ map: silverMap, emissiveMap: silverMap, metalness: 0.7, roughness: 0.26, clearcoat: 0.1, emissive: 0xffffff, emissiveIntensity: 0.2 }, [1, 0], nameRange),
        forming({ map: techMap, emissiveMap: techMap, metalness: 0.2, roughness: 0.3, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0.55 }, [1, 0], nameRange),
    ];
    // Cada letra do nome é uma chapa que se levanta sobre a própria base.
    const plates = [letters.solu, letters.tech].flatMap((d, i) =>
        shapesOf(d).map((shape) => {
            const geometry = extrude([shape], 0.13, 0.012, 2);
            geometry.computeBoundingBox();
            const { min, max } = geometry.boundingBox;
            const hinge = new T3.Group();
            const mesh = new T3.Mesh(geometry, nameMaterials[i]);
            hinge.position.set((min.x + max.x) / 2, min.y, 0);
            mesh.position.copy(hinge.position).negate();
            hinge.add(mesh);
            nameGroup.add(hinge);
            return { hinge, home: hinge.position.clone() };
        }),
    ).sort((a, b) => a.home.x - b.home.x);
    const slogan = new T3.Mesh(solid(`${letters.slogan} ${letters.rules}`, 0.01, 0), new T3.MeshBasicMaterial({ color: 0xd5deee, transparent: true, opacity: 0 }));
    nameGroup.add(slogan);
    logo.add(nameGroup);
    scene.add(logo);

    /* ---------- Arquivos soltos ---------- */
    const PER = 22;
    const decks = makeDecks(PER);
    const cards = Array.from({ length: PER * 6 }, (_, i) => {
        const angle = between(0, Math.PI * 2);
        const reach = between(1.1, 5.6);
        const z = between(-8, 9);
        return {
            mesh: decks[i % 6],
            index: Math.floor(i / 6),
            from: new T3.Vector3(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.72, z),
            turn: new T3.Vector3(between(-1.2, 1.2), between(-1.5, 1.5), between(-0.9, 0.9)),
            spin: new T3.Vector3(between(-0.35, 0.35), between(-0.4, 0.4), between(-0.25, 0.25)),
            size: between(0.5, 0.95),
            pull: between(0, 0.7),
            seed: random(),
        };
    });
    const dummy = new T3.Object3D();
    const axis = new T3.Vector3(0, 0, 1);
    const swirl = (position, k, turns = 3.6) => position.multiplyScalar(1 - k).applyAxisAngle(axis, k * k * turns);
    const moveCards = (t) => {
        const isOut = t < BIRTH || t >= SIGN;
        decks.forEach((deck) => (deck.visible = isOut));
        if (!isOut) return;
        cards.forEach((card) => {
            const { position, rotation, scale } = dummy;
            const { from, turn, spin, size, seed } = card;
            position.copy(from);
            rotation.set(turn.x + spin.x * t, turn.y + spin.y * t, turn.z + spin.z * t);
            let grow = size;
            if (t < SHEETS) {
                // Atravessam o quadro na frente e atrás das letras.
                position.set(((from.x * 1.7 + t * (0.7 + seed) + 9.5) % 19) - 9.5, from.y * 0.8 + (seed < 0.2 ? 0 : Math.sign(from.y) * 0.75), from.z > 0 ? 0.75 + from.z * 0.42 : -1.3 + from.z * 0.6);
                if (from.z > 0) grow *= 0.55;
            } else if (t < CHATS) {
                // Caem do alto sobre a mesa, em volta da palavra.
                const fall = (t - SHEETS) * 2.1 + seed * 9;
                position.set(from.x * 1.35, from.y * 1.1 + Math.sign(from.y) * 1.25, Math.max(-4.2 + seed * 0.8, 4.6 - fall));
                const landed = clamp((fall - 7) / 1);
                rotation.set(turn.x * (1 - landed), turn.y * (1 - landed), turn.z * 2 + spin.z * (1 - landed));
            } else if (t < CORNERS) {
                position.set(from.x * 1.5 + 1, Math.abs(from.y) * 0.9 + 0.7, from.z > 0 ? 0.6 + from.z * 0.4 : -0.8 + from.z);
                position.x -= (t - CHATS) * (0.5 + seed);
                grow *= 0.8;
            } else {
                const k = clamp((t - VORTEX + 0.75 - card.pull) / 1.25);
                const kk = k * k * (2.2 - 1.2 * k);
                position.y += Math.sin(t * 0.5 + seed * 9) * 0.1;
                // Nenhum arquivo tapa as palavras dos cantos.
                if (t < VORTEX && Math.abs(from.x) > (camera.aspect < 0.8 ? 0 : 0.5) && from.z > -2) position.z = -2 - Math.abs(from.z) * 0.6;
                if (t >= SIGN) {
                    position.x *= 1.6;
                    position.y *= 1.6;
                    position.z += 3 + out((t - SIGN) / 1.6) * 16;
                    grow *= step(1.2, 2.6, Math.hypot(position.x, position.y)) * (1 - step(16.7, 17.7, t));
                } else {
                    swirl(position, kk);
                    rotation.x += kk * 3;
                    rotation.y += kk * 2;
                    rotation.z += kk * 3.6;
                    grow = k >= 1 ? 0 : grow * (1 - kk * 0.93);
                }
            }
            scale.setScalar(grow);
            dummy.updateMatrix();
            card.mesh.setMatrixAt(card.index, dummy.matrix);
        });
        decks.forEach((deck) => {
            deck.instanceMatrix.needsUpdate = true;
            deck.material.emissiveIntensity = 0.42;
        });
    };

    /* ---------- Parede de arquivos: viram, acendem e formam a palavra ---------- */
    const COLS = small ? 120 : 190;
    const ROWS = small ? 174 : 84;
    const PITCH = small ? [0.0895, 0.1095] : [0.0573, 0.0702];
    const wallUniforms = { uK: { value: 0 }, uOut: { value: 0 }, uSheet: { value: null } };
    {
        const atlas = Object.assign(document.createElement("canvas"), { width: 480, height: 100 });
        const pen = atlas.getContext("2d");
        decks.forEach((deck, i) => pen.drawImage(deck.material.map.image, i * 80, 0, 80, 100));
        wallUniforms.uSheet.value = new T3.CanvasTexture(atlas);
        wallUniforms.uSheet.value.colorSpace = T3.SRGBColorSpace;
        wallUniforms.uSheet.value.generateMipmaps = true;
        wallUniforms.uSheet.value.anisotropy = 4;
    }
    const wall = (() => {
        const { w, d } = letters.words["operação"];
        // A palavra é desenhada bem pequena: cada ponto dela é um arquivo da parede.
        const raster = Object.assign(document.createElement("canvas"), { width: COLS * 4, height: ROWS * 4 });
        const pen = raster.getContext("2d", { willReadFrequently: true });
        const fit = (COLS * 0.8 * 4) / w;
        pen.setTransform(fit, 0, 0, fit * (PITCH[0] / PITCH[1]), COLS * 2 - (w * fit) / 2, ROWS * 2 + 250 * fit * (PITCH[0] / PITCH[1]));
        d.forEach((path) => pen.fill(new Path2D(path)));
        const { data } = pen.getImageData(0, 0, COLS * 4, ROWS * 4);
        const count = COLS * ROWS;
        const slot = new Float32Array(count * 4);
        const seed = new Float32Array(count * 4);
        for (let i = 0; i < count; i += 1) {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            let ink = 0;
            for (let y = 0; y < 4; y += 1) for (let x = 0; x < 4; x += 1) ink += data[((row * 4 + y) * COLS * 4 + col * 4 + x) * 4 + 3] / 4080;
            slot.set([(col - (COLS - 1) / 2) * PITCH[0], ((ROWS - 1) / 2 - row) * PITCH[1], ink, Math.floor(random() * 6)], i * 4);
            seed.set([random(), random(), random(), random()], i * 4);
        }
        const geometry = new T3.PlaneGeometry(PITCH[0] * 0.88, PITCH[1] * 0.9);
        geometry.setAttribute("aSlot", new T3.InstancedBufferAttribute(slot, 4));
        geometry.setAttribute("aSeed", new T3.InstancedBufferAttribute(seed, 4));
        const material = new T3.ShaderMaterial({
            uniforms: wallUniforms,
            side: T3.DoubleSide,
            vertexShader: `attribute vec4 aSlot,aSeed;uniform float uK,uOut;varying vec2 vU;varying float vInk,vShade,vHot,vRand,vGleam;
                mat2 r(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
                void main(){
                    float come=clamp((uK-aSeed.x*.35-length(aSlot.xy)*.05)/.7,0.,1.);come=1.-pow(1.-come,3.);
                    float wave=uK-.8-(aSlot.x+5.)*.085-aSeed.y*.12;
                    float flip=smoothstep(0.,.42,wave);
                    float lit=smoothstep(.2,.7,aSlot.z);
                    vec3 p=position*(1.+lit*.1*flip);
                    float a=(1.-come)*(4.+aSeed.z*5.)+flip*3.14159*step(.02,lit);
                    p.xz=r(a)*p.xz;
                    p.yz=r((1.-come)*(aSeed.w-.5)*6.)*p.yz;
                    vRand=aSeed.x;float g=aSlot.x+aSlot.y*.5+7.-(uK-1.5)*9.;vGleam=exp(-g*g*.8)+smoothstep(-.7,.6,aSlot.y)*.3;vShade=(.45+.55*abs(cos(a)))*(1.25-.95*smoothstep(1.2,6.,length(aSlot.xy*vec2(.8,1.5))));
                    vec3 q=vec3(aSlot.xy,0.)+vec3((aSeed.yz-.5)*vec2(5.,4.),2.+aSeed.w*4.)*(1.-come);
                    q.z+=lit*(.12+aSeed.w*.05)*flip+sin(flip*3.14159)*.22*step(.02,lit)-dot(aSlot.xy,aSlot.xy)*-.006;
                    q+=vec3(normalize(aSlot.xy+.001)*(1.+aSeed.x*2.)*2.,(aSeed.y-.3)*5.)*uOut;
                    vInk=lit*smoothstep(.45,.55,flip);
                    vHot=sin(flip*3.14159)*lit;
                    vU=vec2((uv.x+aSlot.w)/6.,uv.y);
                    gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(q+p*(1.-uOut*.6),1.);
                }`,
            fragmentShader: `uniform sampler2D uSheet;varying vec2 vU;varying float vInk,vShade,vHot,vRand,vGleam;
                void main(){
                    vec3 m=texture2D(uSheet,vU).rgb;
                    float l=dot(m,vec3(.3,.5,.2));
                    vec3 c=mix(m*(.4+vRand*.45),vec3(.42,.6,1.)*(.62+vRand*.22+l*1.1)+vec3(.34,.38,.38)*vGleam,vInk)*mix(vShade,1.,vInk*.7)+vec3(.05,.45,1.)*vHot*1.5;
                    gl_FragColor=vec4(c,1.);
                }`,
        });
        const mesh = new T3.InstancedMesh(geometry, material, count);
        for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, dummy.matrix.identity());
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
    })();

    /* ---------- Código em partículas: vira as peças e salta no encaixe ---------- */
    const COUNT = small ? 7000 : 15000;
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
    const dustUniforms = { uTime: { value: 0 }, uScale: { value: 1 }, uSheet: { value: glyphTexture() }, uFade: { value: 1 } };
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
                    float hit=t-${DUST_HIT.toFixed(2)};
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

    /* ---------- Câmera: uma lente e um movimento por plano ---------- */
    // tempo, posição, alvo, inclinação, abertura do ângulo, desfoque
    const shots = [
        {
            from: ORDERS,
            wide: [[0, -4.3, -0.35, 1.7, -3, 0.05, 0, 0.06, 30, 1.2], [1.05, 0.2, -0.12, 3.3, 0.5, 0.02, 0, 0.02, 30, 1], [2, 0.5, 0.1, 10, 0.05, 0.1, 0, -0.02, 30, 0.8]],
            tall: [[0, -4.1, -0.35, 2, -3.1, 0.05, 0, 0.1, 40, 1], [1.05, 0.6, -0.1, 4.4, 0.5, 0.05, 0, 0, 46, 0.8], [2, 0, 0.1, 22, 0, 0.05, 0, -0.04, 46, 0.4]],
        },
        {
            from: SHEETS,
            wide: [[SHEETS, 0.5, 0.3, 5.6, 0.3, 0.12, 0, 0.4, 70, 0.7], [CHATS, -0.15, 0.05, 4, -0.08, 0.08, 0, 0.12, 70, 0.7]],
            tall: [[SHEETS, 0.2, 0.7, 10.4, 0.1, 0.25, 0, 1.78, 66, 0.7], [CHATS, 0, 0.1, 8, 0, 0.1, 0, 1.5, 66, 0.7]],
        },
        {
            from: CHATS,
            wide: [[CHATS, -6.4, -1.25, 2.9, -2.1, 0.45, 0, -0.17, 58, 0.8], [CORNERS, -5.2, -1.45, 3.6, -1.3, 0.35, 0, -0.1, 58, 0.8]],
            tall: [[CHATS, -8.6, -1.6, 2.4, -3.2, 0.5, 0, -0.24, 72, 0.7], [CORNERS, -10, -1.9, 4.2, -2.9, 0.3, 0, -0.14, 72, 0.7]],
        },
        {
            from: CORNERS,
            wide: [[CORNERS, 0.5, -0.2, 11, 0, 0, 0, -0.05, 36, 0.7], [5.9, -0.1, 0, 10, 0, 0, 0, 0, 36, 0.7], [VORTEX, 0, 0, 7.4, 0, 0, 0, 0.22, 44, 0.5]],
            tall: [[CORNERS, 0.2, -0.2, 11, 0, 0, 0, -0.05, 36, 0.7], [5.9, 0, 0, 10, 0, 0, 0, 0, 36, 0.7], [VORTEX, 0, 0, 7.4, 0, 0, 0, 0.22, 44, 0.5]],
        },
        {
            from: VORTEX,
            wide: [[VORTEX, 1.2, 0.6, 9.5, 0, 0, 0, -0.5, 78, 0.4], [BIRTH, 0, 0, 3.4, 0, 0, 0, 0.7, 78, 0.4]],
        },
        {
            from: BIRTH,
            wide: [[BIRTH, -3.1, -1.5, 1.5, -1.4, -0.3, 0.1, 0.3, 36, 1.3], [8.3, -2.4, 0.4, 2, -0.9, 0.5, 0.1, 0.1, 36, 1.3], [TENSION, -0.2, 1.7, 2.6, 0.1, 0.55, 0, -0.12, 36, 1.2]],
            tall: [[BIRTH, -3.3, -1.5, 2.2, -1.2, -0.3, 0.1, 0.3, 46, 1.2], [TENSION, -0.2, 1.7, 4, 0.1, 0.45, 0, -0.12, 46, 1.1]],
        },
        {
            from: TENSION,
            wide: [[TENSION, -5.4, -0.9, 2, 0, 0.1, 0, 0.1, 30, 0.9], [FIT, -5, 0.2, 2.9, 0, 0, 0, 0.02, 28, 0.9]],
            tall: [[TENSION, -6.4, -0.9, 2.6, 0, 0.1, 0, 0.1, 38, 0.9], [FIT, -6, 0.2, 3.6, 0, 0, 0, 0.02, 36, 0.9]],
        },
        {
            from: FIT,
            wide: [[FIT, 0.2, -0.3, 7.2, 0, 0, 0, 0.03, 40, 0.5], [HIT, 0.1, -0.2, 6.9, 0, 0, 0, 0.02, 40, 0.5], [10.5, 0, 0, 7.8, 0, 0, 0, 0, 40, 0.5], [ENERGY, 1.9, 0.35, 7.5, 0.1, 0, 0, -0.03, 40, 0.6]],
            tall: [[FIT, 0.2, -0.3, 11.4, 0, 0, 0, 0.03, 40, 0.5], [HIT, 0.1, -0.2, 11, 0, 0, 0, 0.02, 40, 0.5], [10.5, 0, 0, 12.2, 0, 0, 0, 0, 40, 0.5], [ENERGY, 1.7, 0.35, 11.6, 0, 0, 0, -0.03, 40, 0.6]],
        },
        {
            from: ENERGY,
            wide: [[ENERGY, -1.5, -0.6, 1.3, 0, 0.12, 0.1, 0.2, 34, 1.5], [WALL, 0.2, -0.75, 1.75, 0.5, 0.16, 0.18, 0.62, 34, 1.3]],
            tall: [[ENERGY, -1.4, -0.6, 2.8, 0.2, 0.12, 0.1, 0.2, 44, 1.4], [WALL, 0.25, -0.9, 3.4, 0.5, 0.1, 0.18, 0.6, 40, 1.2]],
        },
        {
            from: WALL,
            wide: [[WALL, -5, -0.9, 1.15, -2.9, 0, 0, 0.16, 46, 0.9], [14.4, -1.2, -0.35, 5.2, -0.2, 0, 0, 0.03, 44, 0.5], [15.25, 0, 0, 6.8, 0, 0, 0, 0, 44, 0.3], [SIGN, 0, 0, 3.2, 0, 0, 0, 0, 52, 0.2]],
            tall: [[WALL, -5.2, -1.1, 1.8, -3.2, 0, 0, 0.16, 50, 0.9], [14.2, -1.2, -0.4, 8, -0.8, 0, 0, 0.05, 50, 0.4], [14.75, 0, 0, 25, 0, 0, 0, 0.01, 46, 0.2], [15.25, 0, 0, 24, 0, 0, 0, 0, 46, 0.2], [SIGN, 0, 0, 6, 0, 0, 0, 0, 56, 0.2]],
        },
        {
            from: SIGN,
            isFitted: true,
            wide: [[SIGN, -2.4, 0.9, 17, 0, -0.1, 0, 0.12, 32, 0.3], [16.4, -0.7, -0.2, 10.6, 0, -0.42, 0, 0.02, 32, 0.2], [17.5, 0, -0.45, 9.8, 0, -0.45, 0, 0, 32, 0], [30, 0, -0.45, 9.8, 0, -0.45, 0, 0, 32, 0]],
        },
    ];
    const pose = (path, t) => {
        let i = 0;
        while (i < path.length - 2 && t > path[i + 1][0]) i += 1;
        const [a, b] = [path[i], path[i + 1]];
        const before = path[i - 1];
        const after = path[i + 2];
        const h = b[0] - a[0];
        const k = clamp((t - a[0]) / h);
        const slope = (p, q, n) => (q[n] - p[n]) / (q[0] - p[0]);
        const k2 = k * k;
        const k3 = k2 * k;
        return Array.from({ length: 9 }, (_, n) => {
            const c = n + 1;
            // Nas pontas a câmera já entra e sai em movimento: o corte pega a ação no meio.
            const ma = (before ? slope(before, b, c) : slope(a, b, c)) * h;
            const mb = (after ? slope(a, after, c) : slope(a, b, c)) * h;
            return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * mb;
        });
    };
    let narrow = 1;
    let focusAt = 10;
    let blurOf = 0;
    const target = new T3.Vector3();
    const moveCamera = (t) => {
        const shot = shots.findLast(({ from }) => t >= from);
        const isTall = camera.aspect < 0.8 && shot.tall;
        const [x, y, z, lx, ly, lz, roll, fov, blur] = pose(isTall ? shot.tall : shot.wide, t);
        const far = shot.isFitted ? narrow : isTall ? 1 : Math.max(1, 1.45 / camera.aspect) ** (shot.tall ? 1 : 0.4);
        target.set(lx, ly, lz);
        camera.position.set(x, y, z).sub(target).multiplyScalar(far).add(target);
        focusAt = camera.position.distanceTo(target);
        blurOf = blur;
        // Respiro de câmera na mão, que some na assinatura, e o tranco do encaixe.
        const hand = 0.012 * (1 - step(SIGN, 17, t)) * Math.min(1, focusAt / 5);
        const shake = t > HIT && t < ENERGY ? Math.exp(-(t - HIT) * 6) * 0.09 : 0;
        camera.position.x += Math.sin(t * 71) * shake + (Math.sin(t * 2.3) + Math.sin(t * 5.1) * 0.5) * hand;
        camera.position.y += Math.sin(t * 93) * shake + (Math.cos(t * 1.9) + Math.sin(t * 4.3) * 0.5) * hand;
        camera.up.set(Math.sin(roll), Math.cos(roll), 0);
        camera.lookAt(target);
        if (camera.fov !== fov) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
            dustUniforms.uScale.value = dustScale(fov);
        }
        camera.updateMatrixWorld();
    };

    /* ---------- Lente: foco, brilho e acabamento ---------- */
    const composer = new T3.EffectComposer(renderer, new T3.WebGLRenderTarget(1, 1, { type: T3.HalfFloatType, samples: small ? 2 : 4, depthTexture: new T3.DepthTexture(1, 1) }));
    const TAPS = small ? 14 : 30;
    const focus = new T3.ShaderPass({
        uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uFocus: { value: 10 }, uBlur: { value: 0 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uAspect: { value: 1 } },
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `uniform sampler2D tDiffuse,tDepth;uniform float uFocus,uBlur,uNear,uFar,uAspect;varying vec2 vUv;
            float far(vec2 p){float d=texture2D(tDepth,p).r;return uNear*uFar/(uFar-d*(uFar-uNear));}
            float spot(float z){return min(1.,abs(1.-uFocus/z)*uBlur)*.016;}
            void main(){
                float z=far(vUv),c=spot(z);
                vec3 sum=texture2D(tDiffuse,vUv).rgb;float total=1.;
                float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;
                for(int i=1;i<${TAPS};i++){
                    float r=sqrt(float(i)/${TAPS}.)*.016;
                    a+=2.39996;
                    vec2 p=vUv+vec2(cos(a)/uAspect,sin(a))*r;
                    float zs=far(p),cs=spot(zs);
                    if(zs>z)cs=min(cs,c*2.);
                    float m=smoothstep(r-.0012,r+.0012,cs);
                    sum+=mix(sum/total,min(texture2D(tDiffuse,p).rgb,vec3(6.)),m);total+=1.;
                }
                gl_FragColor=vec4(sum/total,1.);
            }`,
    });
    const paintFocus = focus.render;
    focus.render = (gl, write, read, ...rest) => {
        focus.uniforms.tDepth.value = read.depthTexture;
        paintFocus.call(focus, gl, write, read, ...rest);
    };
    const bloom = new T3.UnrealBloomPass(new T3.Vector2(256, 256), 0.42, 0.6, 0.9);
    const lens = new T3.ShaderPass({
        uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uClean: { value: 0 }, uBars: { value: 0 }, uDark: { value: 0 } },
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `uniform sampler2D tDiffuse;uniform float uBlur,uFlash,uTime,uAspect,uClean,uBars,uDark;varying vec2 vUv;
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
                col*=1.-uDark;
                float bar=(uAspect<1.?.055:clamp(.5-.5*uAspect/2.2,0.,.1))*uBars;
                col=mix(col,vec3(.0,.0008,.004),step(vUv.y,bar)+step(1.-bar,vUv.y));
                gl_FragColor=vec4(col,1.);
            }`,
    });
    composer.addPass(new T3.RenderPass(scene, camera));
    composer.addPass(focus);
    composer.addPass(bloom);
    composer.addPass(new T3.OutputPass());
    composer.addPass(lens);

    let ratio = Math.min(devicePixelRatio, small ? 1.75 : 1.5);
    let canBlur = true;
    const heightOf = () => canvas.clientHeight || innerHeight;
    const dustScale = (fov) => (heightOf() * ratio) / (2 * Math.tan((fov * Math.PI) / 360));
    const resize = () => {
        const width = canvas.clientWidth || innerWidth;
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, heightOf(), false);
        composer.setPixelRatio(ratio);
        composer.setSize(width, heightOf());
        camera.aspect = width / heightOf();
        camera.updateProjectionMatrix();
        narrow = Math.max(1, 1.12 / camera.aspect);
        lens.uniforms.uAspect.value = camera.aspect;
        focus.uniforms.uAspect.value = camera.aspect;
        dustUniforms.uScale.value = dustScale(camera.fov);
    };

    /* No fim o símbolo voa até o lugar exato do símbolo da home. */
    const LENS = 32;
    const land = new T3.Vector3();
    let landScale = 1;
    const aim = (box) => {
        const perPixel = (2 * 9.8 * narrow * Math.tan((LENS * Math.PI) / 360)) / heightOf();
        landScale = (box.height * perPixel) / (1386 * UNIT);
        land.set((box.left + box.width / 2 - innerWidth / 2) * perPixel, -0.45 - (box.top + box.height / 2 - innerHeight / 2) * perPixel, 0);
    };

    /* ---------- Encenação do texto ---------- */
    const setBeam = ({ ink }, x, width, power) => ink.uBeam.value.set(x, width, power);
    const moveWords = (t) => {
        everyWord.forEach(({ halves }) => halves.forEach(({ group }) => (group.visible = false)));
        const isTall = camera.aspect < 0.8;
        if (t < SHEETS) {
            const { group, ink, marks } = words.orders;
            group.visible = true;
            settle(words.orders);
            marks.forEach(({ mesh, turn }, i) => {
                mesh.rotation.y = turn.y * 0.14;
                mesh.position.z = turn.z * 0.12 + Math.sin(t * 1.4 + i) * 0.03;
            });
            // A luz chega antes da câmera e revela uma letra por vez.
            const lit = step(1, 1.7, t);
            ink.uGlow.value = mix(0.015, 0.34, lit);
            setBeam(words.orders, mix(-4.6, 6.5, clamp(t / 1.75)), 1.1, 0.7);
        } else if (t < CHATS) {
            const { group, ink, marks } = words.sheets;
            group.visible = true;
            settle(words.sheets);
            marks.forEach(({ mesh, seed }, i) => {
                // Torres de alturas diferentes, vistas de cima.
                const rise = out((t - SHEETS + 0.25 - i * 0.03) / 0.6);
                mesh.scale.z = 7 + seed * 3;
                mesh.position.z = -mesh.scale.z * 0.25 + (rise - 1) * 1.6 + seed * 0.2;
            });
            ink.uGlow.value = 0.3;
            setBeam(words.sheets, mix(-6, 7, clamp((t - SHEETS) / 1.3)), 1.4, 0.2);
        } else if (t < CORNERS) {
            const { group, ink, marks } = words.chats;
            group.visible = true;
            settle(words.chats);
            marks.forEach(({ mesh, turn }, i) => {
                const lean = 1 - out((t - CHATS + 0.3 - i * 0.05) / 0.8);
                mesh.position.y += lean * 0.7;
                mesh.rotation.z = turn.z * 0.05 + lean * 0.25;
                mesh.scale.z = 1.8;
            });
            ink.uGlow.value = 0.26;
            setBeam(words.chats, mix(-7, 7, clamp((t - CHATS) / 1.2)), 1.6, 0.25);
        } else if (t < BIRTH) {
            const halfH = 10 * Math.tan((36 * Math.PI) / 360);
            const halfW = halfH * camera.aspect;
            const spots = isTall ? [[-0.26, 0.62, -0.4], [0.36, 0.22, 0.4], [-0.3, -0.2, 0.2], [0.18, -0.6, -0.4]] : [[-0.6, 0.5, -1.1], [0.56, 0.42, 0.7], [-0.52, -0.46, 0.9], [0.54, -0.48, -0.7]];
            const size = isTall ? halfW * 0.29 : 0.82;
            const isInside = t >= VORTEX;
            words.corners.forEach((word, n) => {
                const [px, py, pz] = spots[n];
                word.group.visible = true;
                // Cada palavra acende no seu canto, uma depois da outra.
                const on = step(0, 0.16, t - CORNERS - 0.1 - n * 0.24);
                word.ink.uGlow.value = 0.03 + on * 0.33 + Math.exp(-Math.max(0, t - CORNERS - 0.1 - n * 0.24) * 5) * on * 0.6;
                setBeam(word, 0, 1, 0);
                word.marks.forEach(({ mesh, home, turn, seed }) => {
                    const k = clamp((t - 5.95 - seed * 0.4) / 1.25);
                    const kk = k * k * (2.2 - 1.2 * k);
                    mesh.position.copy(home).multiplyScalar(size);
                    mesh.position.x += px * halfW + turn.x * kk;
                    mesh.position.y += py * halfH + Math.sin(t * 0.9 + n * 2) * 0.05;
                    mesh.position.z += pz + kk * 2.4;
                    swirl(mesh.position, kk, 3.2);
                    mesh.rotation.set(turn.x * kk * 4, (n % 2 ? -0.16 : 0.16) + turn.y * kk * 4, (n % 2 ? 0.05 : -0.05) + turn.z * kk * 4);
                    mesh.scale.setScalar(size * (1 - kk * 0.9));
                });
            });
            // As palavras de antes também entram na corrente.
            if (isInside) [words.orders, words.sheets, words.chats].forEach((word, n) => {
                word.group.visible = true;
                word.ink.uGlow.value = 0.3;
                setBeam(word, 0, 1, 0);
                word.marks.forEach(({ mesh, turn, seed }, i) => {
                    const k = clamp((t - VORTEX + 0.45 - seed * 0.5) / 1.2);
                    const kk = k * k * (2.2 - 1.2 * k);
                    const angle = i * 2.4 + n * 0.8;
                    const reach = 2.4 + seed * 2.6;
                    mesh.position.set(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.8, 1 + turn.z * 4);
                    swirl(mesh.position, kk);
                    mesh.rotation.set(turn.x * (1 + kk * 4), turn.y * (1 + kk * 4), turn.z * 2 + kk * 3);
                    mesh.scale.setScalar(1.25 * (1 - kk * 0.92));
                });
            });
        } else if (between01(FIT, ENERGY, t)) {
            const loose = 1 - step(FIT - 0.35, HIT, t) ** 2;
            const after = Math.max(0, t - HIT);
            const spots = isTall ? [[-0.35, 2.35, 0, 0.62], [0, -2.45, 0.2, 0.52]] : [[-2.5, 0.94, -0.7, 0.72], [1.78, -1, 0.72, 0.58]];
            [words.all, words.fits].forEach(({ halves }, n) => {
                const [x, y, z, size] = spots[n];
                halves.forEach(({ group, ink }, i) => {
                    // As metades correm pelo corte, no mesmo sentido das peças do símbolo.
                    const slide = loose * (i ? -1 : 1) * 3.4;
                    // A onda do encaixe empurra a palavra quando passa.
                    const push = Math.exp(-after * 4) * Math.sin(after * 16) * 0.16;
                    group.visible = true;
                    group.position.set(x + slide * 0.743, y + slide * 0.669, z + push * (t > HIT ? 1 : 0));
                    group.rotation.set(0, (n ? -0.12 : 0.14) * (1 - step(HIT, ENERGY, t) * 0.4), 0);
                    group.scale.setScalar(size);
                    ink.uGlow.value = mix(0.3, 0.38, step(HIT, HIT + 0.3, t));
                    ink.uSeam.value = t < HIT ? 0.6 : 5 * Math.exp(-after * 4.5);
                    ink.uBeam.value.set(mix(-7, 9, clamp((t - HIT - 0.35) / 1.4)), 1.2, t > HIT + 0.35 ? 0.16 : 0);
                });
            });
        } else if (between01(ENERGY, WALL, t)) {
            const { group, marks, ink } = words.yours;
            group.visible = true;
            settle(words.yours);
            group.position.set(0.47, 0.055, 0.185);
            group.rotation.set(0, 0, -0.84);
            group.scale.setScalar(0.158);
            ink.uGlow.value = 0;
            // A energia sai do circuito e acende a gravação.
            setBeam(words.yours, mix(-0.4, 1.9, clamp((t - ENERGY - 0.1) / 0.7)), 0.4, 1.6);
            ink.uGlow.value = 0.75 * step(0.3, 0.75, t - ENERGY);
            marks.forEach(({ mesh }) => (mesh.position.z = 0));
        }
    };
    const moveName = (t) => {
        const erased = step(17.75, 18.2, t);
        nameGroup.visible = t > SIGN && erased < 1;
        nameMaterials.forEach((material) => (material.uniformsOfFilm.uReveal.value = 1 - erased));
        plates.forEach(({ hinge, home }, i) => {
            const k = out((t - SIGN - 0.55 - i * 0.055) / 0.75);
            hinge.visible = k > 0;
            hinge.position.copy(home);
            hinge.position.z = (1 - k) * 0.5;
            hinge.rotation.x = (1 - k) * 1.62;
        });
        const shine = Math.exp(-(((t - 17.05) / 0.35) ** 2));
        nameMaterials[0].emissiveIntensity = 0.2 + shine * 0.25;
        nameMaterials[1].emissiveIntensity = 0.55 + shine * 0.3;
        slogan.material.opacity = step(16.75, 17.2, t) * (1 - step(17.7, 17.95, t));
        slogan.position.z = (1 - out((t - 16.75) / 0.8)) * -0.6;
    };

    const render = (t) => {
        moveCamera(t);
        moveCards(t);
        moveWords(t);
        moveName(t);

        const birth = birthTime(t);
        const lock = step(5.7, DUST_HIT, birth);
        const drive = lock * lock;
        blue.position.copy(OFFSET.blue).multiplyScalar(1 - drive);
        silver.position.copy(OFFSET.silver).multiplyScalar(1 - drive);
        const kick = t > HIT && t < ENERGY ? Math.exp(-(t - HIT) * 5) : 0;
        blue.material.uniformsOfFilm.uReveal.value = clamp((birth - 3.95) / 1.9);
        silver.material.uniformsOfFilm.uReveal.value = clamp((birth - 4.15) / 1.9);
        const hasLogo = !between01(WALL, SIGN, t);
        blue.visible = hasLogo && birth > 3.9;
        silver.visible = hasLogo && birth > 4.1;

        flow.uFlow.value = clamp((t - HIT + 0.05) / 0.8);
        flow.uTime.value = t;
        circuits.forEach((line) => (line.visible = hasLogo && flow.uFlow.value > 0));
        const leave = step(LEAVE, END, t);
        flow.uPower.value = 1 - leave;
        // Na assinatura a cor já é quase a da logo; no pouso, é exatamente a dela.
        const flat = 0.6 * step(SIGN + 0.3, 16.9, t) + 0.4 * step(18.2, 18.8, t);
        flow.uFlat.value = flat;
        blue.material.uniformsOfFilm.uFlat.value = flat;
        silver.material.uniformsOfFilm.uFlat.value = flat;
        silver.material.envMapIntensity = between01(ENERGY, WALL, t) ? 0.8 : 1.5;
        spark.intensity = kick * 2.5 + 1.6 * step(HIT, HIT + 0.8, t) * (1 - leave) * (hasLogo ? 1 : 0) * (between01(ENERGY, WALL, t) ? 0.35 : 1);

        logo.position.copy(land).multiplyScalar(leave);
        logo.scale.setScalar(mix(1, landScale, leave));
        logo.scale.z = mix(1, 0.06, leave) * mix(1, landScale, leave);

        wall.visible = between01(WALL, SIGN, t);
        wallUniforms.uK.value = t - WALL + 0.85;
        wallUniforms.uOut.value = step(15.2, 15.75, t);

        scene.environmentRotation.set(0.2 * Math.sin(t * 0.7), 0.75 * Math.sin(t * 0.62 - 1.2), 0);
        dustUniforms.uTime.value = birth;
        dustUniforms.uFade.value = (1 - step(17.2, 18, t)) * (t < VORTEX ? 0.6 : 1);
        skyUniforms.uTime.value = t;
        skyUniforms.uPower.value = 1 - leave;
        waveUniforms.uK.value = clamp((t - HIT) / 1.3);
        wave.visible = between01(HIT, HIT + 1.3, t);

        bloom.strength = 0.36 * (1 - leave * 0.9) + kick * 0.3;
        const rush = 0.34 * step(6.2, VORTEX, t) * (t < BIRTH ? 1 : 0) + 0.4 * step(15.25, SIGN, t) * (t < SIGN ? 1 : 0) + (t >= SIGN ? 0.4 * (1 - step(SIGN, SIGN + 0.7, t)) : 0);
        lens.uniforms.uBlur.value = rush + kick * 0.26 + 0.1 * step(17.9, 18.3, t) * (1 - step(18.4, 18.9, t));
        lens.uniforms.uFlash.value = kick * 0.4 + 0.5 * step(7.3, BIRTH, t) * (t < BIRTH ? 1 : Math.exp(-(t - BIRTH) * 7));
        lens.uniforms.uTime.value = t;
        lens.uniforms.uClean.value = leave;
        lens.uniforms.uBars.value = 1 - step(17.6, 18.4, t);
        lens.uniforms.uDark.value = 1 - step(0, 0.45, t);
        focus.enabled = canBlur && blurOf > 0.01;
        focus.uniforms.uFocus.value = focusAt;
        focus.uniforms.uBlur.value = blurOf;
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
            // Desenha um quadro de cada plano por trás da capa, para nada engasgar na estreia.
            for (const t of [1, 2.6, 4, 5.5, 7, 8.2, 9.2, HIT + 0.2, 12.6, 14.4, 17, 0]) {
                render(t);
                await new Promise((resolve) => setTimeout(resolve));
            }
        },
        slower: () => {
            // Primeiro sai o desfoque, que é o mais caro; depois cai a resolução.
            if (canBlur) {
                canBlur = false;
                return;
            }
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

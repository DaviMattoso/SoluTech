"use strict";

/* =========================================================
   PALCO DO SITE
   Continua o filme de abertura. Um canvas fixo atrás das áreas escuras, em que
   a rolagem é a câmera: o símbolo reage ao cursor na abertura, se abre para a
   pessoa atravessar, solta um arquivo para cada pedido na consultoria, é
   construído no método e se encaixa conforme o formulário é preenchido.
========================================================= */
(() => {
    const root = document.documentElement;
    const { isSupported, loadKit } = window.SoluTechGraphics;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches || navigator.connection?.saveData || !isSupported()) return;

    const find = (selector) => document.querySelector(selector);
    const mark = find(".mark");
    const opening = find(".opening");
    const dive = find(".dive");
    const consulting = find(".consulting");
    const method = find(".method");
    const methodStage = find(".method-stage > div");
    const steps = [...document.querySelectorAll(".steps li")];
    const stepList = find(".steps");
    const contact = find(".contact");
    const contactStage = find(".contact-stage");
    const fields = [...document.querySelectorAll("#contact-form :is(input, textarea)[required]")];
    const ordersDial = find("#dial-orders");
    const minutesDial = find("#dial-minutes");

    // O espaço do mergulho e a coluna do método entram já, para a página não mudar de altura depois.
    root.classList.add("has-stage");

    const build = () => {
        const canvas = document.createElement("canvas");
        canvas.className = "stage";
        canvas.setAttribute("aria-hidden", "true");
        find(".galaxy, .skip-link").after(canvas);

        const kit = window.createBrandKit(canvas, { alpha: true, antialias: true });
        const { T3, UNIT, OFFSET, small, clamp, mix, step, between, renderer, scene, camera, spark, logo, blue, silver, circuits, flow, makeDecks, glyphTexture } = kit;
        const DISTANCE = 10;
        const TALL = 1386 * UNIT;
        camera.position.set(0, 0, DISTANCE);
        scene.add(logo);

        /* ---------- Arquivos ---------- */
        const PER = 20;
        const decks = makeDecks(PER);
        const cards = Array.from({ length: PER * 6 }, (_, i) => {
            const angle = i * 2.39996 + between(-0.3, 0.3);
            return {
                mesh: decks[i % 6],
                index: Math.floor(i / 6),
                angle,
                reach: between(0.35, 1),
                deep: between(0, 1),
                field: new T3.Vector3(between(-1, 1), between(-1, 1), between(-5, 1.5)),
                turn: new T3.Vector3(between(-0.9, 0.9), between(-0.9, 0.9), between(-0.6, 0.6)),
                size: between(0.6, 1),
                shown: 0,
            };
        });
        const dummy = new T3.Object3D();
        // Os arquivos encolhem perto dos textos, para nunca atrapalhar a leitura.
        let quiet = [];
        const readQuiet = (section) => {
            quiet = [...section.querySelectorAll("[data-quiet], .steps li")].map((node) => node.getBoundingClientRect()).filter(isOn);
        };
        const calm = (x, y, z) => {
            const near = DISTANCE / (DISTANCE - z);
            const px = width / 2 + (x * near) / perPixel;
            const py = height / 2 - (y * near) / perPixel;
            return quiet.reduce((room, box) => {
                const far = Math.hypot(Math.max(box.left - px, 0, px - box.right), Math.max(box.top - py, 0, py - box.bottom));
                return Math.min(room, step(40, 130, far));
            }, 1);
        };
        const put = (card, size) => {
            const scale = size > 0 && quiet.length ? size * calm(dummy.position.x, dummy.position.y, dummy.position.z) : size;
            dummy.scale.setScalar(Math.max(scale, 0.0001));
            dummy.updateMatrix();
            card.mesh.setMatrixAt(card.index, dummy.matrix);
        };

        /* ---------- Porta: o arquivo claro que vira a próxima seção ---------- */
        const doorShape = new T3.Shape();
        doorShape.moveTo(-0.5, -0.47).lineTo(-0.5, 0.47).quadraticCurveTo(-0.5, 0.5, -0.47, 0.5).lineTo(0.47, 0.5).quadraticCurveTo(0.5, 0.5, 0.5, 0.47)
            .lineTo(0.5, -0.47).quadraticCurveTo(0.5, -0.5, 0.47, -0.5).lineTo(-0.47, -0.5).quadraticCurveTo(-0.5, -0.5, -0.5, -0.47);
        const door = new T3.Mesh(new T3.ExtrudeGeometry(doorShape, { depth: 0.001, bevelEnabled: false }), new T3.MeshBasicMaterial({ toneMapped: false }));
        scene.add(door);

        /* ---------- Caracteres que saltam no encaixe ---------- */
        const COUNT = small ? 260 : 520;
        const dust = new T3.BufferGeometry();
        dust.setAttribute("position", new T3.BufferAttribute(Float32Array.from({ length: COUNT * 3 }, () => between(-1, 1)), 3));
        dust.setAttribute("aSeed", new T3.BufferAttribute(Float32Array.from({ length: COUNT * 2 }, (_, i) => (i % 2 ? Math.floor(between(0, 15.99)) : between(0, 1))), 2));
        const burst = { uAge: { value: 9 }, uScale: { value: 1 }, uSheet: { value: glyphTexture() } };
        const particles = new T3.Points(
            dust,
            new T3.ShaderMaterial({
                uniforms: burst,
                transparent: true,
                depthWrite: false,
                blending: T3.AdditiveBlending,
                vertexShader: `attribute vec2 aSeed;uniform float uAge,uScale;varying float vA,vG,vS;
                    void main(){
                        float s=aSeed.x,e=1.-exp(-uAge*2.6);
                        vec3 q=normalize(position+vec3(.001))*(.5+e*(.9+s*2.6));
                        vec4 v=modelViewMatrix*vec4(q,1.);
                        gl_Position=projectionMatrix*v;
                        gl_PointSize=clamp((.05+s*.05)*uScale/-v.z,1.,48.);
                        vA=exp(-uAge*(1.3+s*1.6))*smoothstep(0.,.08,uAge);vG=aSeed.y;vS=s;
                    }`,
                fragmentShader: `uniform sampler2D uSheet;varying float vA,vG,vS;
                    void main(){
                        vec2 uv=(vec2(mod(vG,4.),floor(vG/4.))+gl_PointCoord)/4.;
                        float a=texture2D(uSheet,vec2(uv.x,1.-uv.y)).a*vA;
                        if(a<.01)discard;
                        gl_FragColor=vec4(mix(vec3(.1,.45,1.),vec3(.7,.88,1.),vS),a);
                        #include <colorspace_fragment>
                    }`,
            }),
        );
        particles.frustumCulled = false;
        logo.add(particles);

        /* ---------- Estado ---------- */
        const pointer = { x: 0, y: 0, tiltX: 0, tiltY: 0, near: 0, isInside: false };
        let width = 1;
        let height = 1;
        let perPixel = 1;
        let ratio = Math.min(devicePixelRatio, small ? 1.75 : 1.5);
        let time = 0;
        let gap = 0;
        let depth = 0.35;
        let flat = 1;
        let built = 0;
        let filled = 0;
        let hit = 9;
        let wasBuilt = false;
        let wasFilled = false;
        let doorColor = "";
        const doorTone = new T3.Color();

        const resize = () => {
            width = innerWidth;
            height = innerHeight;
            renderer.setPixelRatio(ratio);
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            perPixel = (2 * DISTANCE * Math.tan((camera.fov * Math.PI) / 360)) / height;
            burst.uScale.value = (height * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
        };
        const follow = (current, target, speed, passed) => current + (target - current) * (1 - Math.exp(-speed * passed));
        const strike = () => {
            hit = 0;
        };
        const isOn = (box) => box.bottom > 0 && box.top < height;

        /** Põe o símbolo em cima de um elemento da página. */
        const place = (box, lift = 0) => {
            const scale = (box.height * perPixel) / TALL;
            logo.position.set((box.left + box.width / 2 - width / 2) * perPixel, -(box.top + box.height / 2 - height / 2) * perPixel, lift);
            return scale;
        };
        const pose = (scale, open, push = 0) => {
            const kick = Math.exp(-hit * 5) * 0.05;
            logo.scale.set(scale, scale, scale * depth);
            blue.position.copy(OFFSET.blue).multiplyScalar(open - kick);
            silver.position.copy(OFFSET.silver).multiplyScalar(open - kick);
            blue.position.z += push * 0.4;
            silver.position.z += push * 1.1;
            circuits.forEach((line) => (line.position.z = -push * 0.8));
        };
        const show = (isVisible) => {
            logo.visible = isVisible;
        };
        const paint = (amount) => {
            flow.uFlat.value = amount;
            blue.material.uniformsOfFilm.uFlat.value = amount;
            silver.material.uniformsOfFilm.uFlat.value = amount;
        };
        const reveal = (first, second, energy) => {
            blue.material.uniformsOfFilm.uReveal.value = first;
            silver.material.uniformsOfFilm.uReveal.value = second;
            blue.visible = first > 0;
            silver.visible = second > 0;
            flow.uFlow.value = energy;
            circuits.forEach((line) => (line.visible = energy > 0));
        };
        const tilt = (amount, x = 0, y = 0) => {
            logo.rotation.set(x + pointer.tiltX * 0.3 * amount + Math.sin(time * 0.7) * 0.035, y + pointer.tiltY * 0.46 * amount + Math.sin(time * 0.53) * 0.07, 0);
        };

        /* ---------- Cenas ---------- */
        const sceneOpening = (passed) => {
            const box = mark.getBoundingClientRect();
            const start = opening.offsetHeight + dive.offsetHeight + opening.offsetTop - height * 0.85;
            // No celular a abertura passa da tela: a travessia espera os atalhos aparecerem.
            const begin = Math.max(0, opening.offsetTop + opening.offsetHeight - height);
            const d = clamp((scrollY - begin) / Math.max(start - begin, 1));
            // O texto sai antes da travessia, para não ficar por cima das peças.
            opening.style.setProperty("--away", step(0.08, 0.44, d).toFixed(3));
            const inside = pointer.isInside && d < 0.05 ? 1 : 0;
            pointer.near = follow(pointer.near, inside, 5, passed);
            depth = follow(depth, 1, 2.4, passed);
            flat = follow(flat, 0.45, 1.6, passed);
            gap = follow(gap, inside * 0.22, 6, passed);

            quiet = [];
            // Do lugar dele na página até o centro da tela, e então através das duas peças.
            const travel = step(0, 0.46, d);
            const through = step(0.3, 0.86, d);
            const scale = place(box);
            const from = logo.position.clone();
            const size = Math.min(1.5, (width * perPixel * 0.8) / 2.17);
            logo.position.set(mix(from.x, 0, travel), mix(from.y, 0, travel), 10 * (1 - Math.exp(-2.85 * through)));
            show(through < 1);
            reveal(1, 1, 1);
            paint(flat);
            tilt(1 - through * 0.7, through * 0.1, Math.sin(travel * Math.PI) * -0.5);
            pose(mix(scale, size, travel), gap + through * 3.1);

            // Os arquivos passam pela pessoa.
            cards.forEach((card) => {
                const run = clamp((d - 0.08 - card.deep * 0.36) / 0.48);
                const spread = 1.2 + card.reach * 4.4;
                dummy.position.set(Math.cos(card.angle) * spread * mix(0.25, 1, run), Math.sin(card.angle) * spread * 0.62 * mix(0.25, 1, run), mix(-26, 9.6, run * run));
                dummy.rotation.set(card.turn.x * (1 + run * 2), card.turn.y * (1 + run * 2), card.turn.z * (1 + run * 3));
                put(card, run > 0 && run < 1 ? card.size * step(0, 0.25, run) : 0);
            });

            // E um deles, claro, cresce até ser a próxima página.
            const grow = clamp((d - 0.5) / 0.48);
            door.visible = grow > 0;
            if (grow > 0) {
                const color = getComputedStyle(find("#solucoes")).backgroundColor;
                if (color !== doorColor) {
                    doorColor = color;
                    doorTone.set(color);
                }
                // Nasce no azul dos outros arquivos e clareia aos poucos, sem clarão.
                door.material.color.set(0x16357f).lerp(doorTone, step(0.05, 0.8, grow));
                // O tamanho cresce em ritmo constante para o olho e desacelera ao chegar.
                const near = 1 - (1 - grow) ** 1.7;
                const size = 0.028 ** (1 - near);
                const full = Math.max(width, height) * perPixel * 1.12;
                door.position.z = mix(-7, 0, near);
                door.scale.set(full * size * mix(0.8, width < height ? 0.75 : 1, near), full * size, 1);
                door.rotation.set((1 - near) * 0.7, (1 - near) * -1.1, (1 - near) * 0.4);
            }
        };

        const sceneConsulting = (passed, box) => {
            show(false);
            door.visible = false;
            readQuiet(consulting);
            const orders = Number(ordersDial.value);
            const hurry = Number(minutesDial.value);
            const middle = -(box.top + box.height / 2 - height / 2) * perPixel;
            const tall = box.height * perPixel;
            const wide = width * perPixel;
            cards.forEach((card, i) => {
                card.shown = follow(card.shown, i < orders ? 1 : 0, 5, passed);
                const near = 1 - card.field.z / DISTANCE;
                const pace = time * (0.12 + hurry * 0.05);
                dummy.position.set(
                    card.field.x * wide * 0.52 * near + Math.sin(pace + card.angle) * 0.14 + pointer.tiltY * card.field.z * 0.12,
                    (middle * mix(0.6, 1, card.reach) + card.field.y * tall * 0.52) * near + Math.cos(pace * 1.1 + card.angle) * 0.14 - pointer.tiltX * card.field.z * 0.12 - (1 - card.shown) * 1.5,
                    card.field.z,
                );
                dummy.rotation.set(card.turn.x + Math.sin(pace + card.angle) * 0.5, card.turn.y + Math.cos(pace + card.deep * 9) * 0.6, card.turn.z);
                put(card, card.shown * card.size * 0.86);
            });
        };

        const sceneMethod = (passed) => {
            const list = stepList.getBoundingClientRect();
            const box = methodStage.getBoundingClientRect();
            // Lado a lado, a construção segue os passos. Empilhada, segue a própria figura.
            const target = width > 960 ? clamp((height * 0.62 - list.top) / (list.height * 0.92)) : clamp((height * 0.95 - box.top) / (height * 0.72));
            built = follow(built, target, 5, passed);
            readQuiet(method);
            const scale = place(box) * 0.82;
            const read = step(0, 0.34, built);
            const shape = clamp((built - 0.3) / 0.42);
            const fit = step(0.72, 0.9, built);
            if (fit > 0.98 && !wasBuilt) strike();
            wasBuilt = fit > 0.98;

            show(true);
            door.visible = false;
            depth = 1;
            reveal(clamp(shape * 1.2), clamp(shape * 1.2 - 0.2), read);
            paint(0.3);
            tilt(0.8, 0, (1 - built) * -0.7 + 0.1);
            pose(scale, (1 - fit) * 0.9);

            // Os arquivos soltos entram no símbolo enquanto o problema é entendido.
            const center = logo.position;
            cards.forEach((card) => {
                const pull = clamp((built - card.deep * 0.2) / 0.34);
                const around = card.angle + time * 0.12 + pull * pull * 3;
                const reach = mix(0.35 + card.reach * 1.25, 0.05, pull * pull) * scale;
                dummy.position.set(center.x + Math.cos(around) * reach, center.y + Math.sin(around) * reach, center.z + Math.sin(card.angle * 3) * reach * 0.5);
                dummy.rotation.set(card.turn.x + time * 0.2, card.turn.y + pull * 3, card.turn.z);
                put(card, (1 - pull * pull) * card.size * 0.36 * scale);
            });
        };

        const sceneContact = (passed) => {
            const done = fields.filter((field) => (field.type === "checkbox" ? field.checked : field.value.trim() && field.validity.valid)).length;
            filled = follow(filled, done / fields.length, 4, passed);
            const box = contactStage.getBoundingClientRect();
            const scale = place(box) * 0.8;
            const isWhole = done === fields.length && filled > 0.985;
            if (isWhole && !wasFilled) strike();
            wasFilled = isWhole;

            show(box.height > 0);
            door.visible = false;
            depth = 1;
            reveal(1, 1, mix(0.35, 1, filled));
            paint(0.35);
            tilt(1, 0, (1 - filled) * -0.45);
            pose(scale, (1 - filled) * 1.15 * (1 - (isWhole ? 1 : 0)), (1 - filled) * 0.25);
            hideCards();
        };

        const hideCards = () => cards.forEach((card) => {
            dummy.position.set(0, 0, 50);
            put(card, 0);
        });

        const markSteps = () => {
            const list = stepList.getBoundingClientRect();
            stepList.style.setProperty("--built", clamp((height * 0.62 - list.top) / list.height).toFixed(4));
            steps.forEach((item) => item.classList.toggle("is-lit", item.getBoundingClientRect().top < height * 0.68));
        };

        /** Desenha a cena que está na tela. Devolve falso quando não há nada a mostrar. */
        let isBlank = false;
        const render = (passed) => {
            const boxes = { method: method.getBoundingClientRect(), contact: contact.getBoundingClientRect(), consulting: consulting.getBoundingClientRect(), solutions: find("#solucoes").getBoundingClientRect() };
            const middle = height / 2;
            const nearest = ["method", "contact"].filter((name) => isOn(boxes[name])).sort((a, b) => {
                const far = ({ top, bottom }) => Math.max(0, top - middle, middle - bottom);
                return far(boxes[a]) - far(boxes[b]);
            })[0];
            if (boxes.solutions.top > 0) sceneOpening(passed);
            else if (isOn(boxes.consulting)) sceneConsulting(passed, boxes.consulting);
            else if (nearest === "method") sceneMethod(passed);
            else if (nearest === "contact") sceneContact(passed);
            else {
                if (!isBlank) renderer.clear();
                isBlank = true;
                return false;
            }
            isBlank = false;
            if (isOn(boxes.method)) markSteps();

            const kick = Math.exp(-hit * 4);
            spark.intensity = (1.2 + kick * 9) * (logo.visible ? 1 : 0);
            spark.position.set(logo.position.x, logo.position.y, logo.position.z + 0.6);
            burst.uAge.value = hit;
            particles.visible = hit < 3;
            flow.uTime.value = time;
            flow.uPower.value = 1;
            scene.environmentRotation.set(pointer.tiltX * 0.35, 0.5 * Math.sin(time * 0.35) + pointer.tiltY * 0.7, 0);
            decks.forEach((deck) => {
                deck.instanceMatrix.needsUpdate = true;
                deck.material.emissiveIntensity = 0.34;
            });
            renderer.render(scene, camera);
            return true;
        };

        /* ---------- Travessia curta ----------
           Da abertura até Soluções, cada giro da roda do mouse anda mais, com partida
           e chegada macias e um limite de velocidade, para a cena não atropelar.
           A pessoa continua no controle: dá para parar no meio ou voltar. */
        const GAIN = 2.4;
        const SPRING = 6.2;
        const TOP_SPEED = 1.15; // alturas de tela por segundo
        const passage = { goal: 0, spot: 0, speed: 0, frame: 0, last: 0, isOn: false };
        const passageEnd = () => find("#solucoes").offsetTop - parseFloat(getComputedStyle(root).scrollPaddingTop);
        const walk = (now) => {
            passage.frame = 0;
            // Outra coisa moveu a página (teclado, barra de rolagem, link): ela tem prioridade.
            if (Math.abs(scrollY - passage.spot) > 3) return;
            // O navegador arredonda scrollY: a conta segue na posição exata.
            const passed = clamp((now - passage.last) / 1000, 0, 0.034);
            passage.last = now;
            const limit = TOP_SPEED * height;
            const pull = (passage.goal - passage.spot) * SPRING * SPRING - 2 * SPRING * passage.speed;
            passage.speed = clamp(passage.speed + pull * passed, -limit, limit);
            const next = clamp(passage.spot + passage.speed * passed, 0, passageEnd());
            const isThere = Math.abs(passage.goal - next) < 0.6 && Math.abs(passage.speed) < 20;
            passage.spot = isThere ? passage.goal : next;
            scrollTo({ top: passage.spot, behavior: "instant" });
            if (!isThere) passage.frame = requestAnimationFrame(walk);
        };
        const onWheel = (event) => {
            if (event.ctrlKey || event.shiftKey || event.defaultPrevented || !event.deltaY || !root.classList.contains("stage-on")) return;
            const end = passageEnd();
            const isMoving = passage.frame !== 0;
            const from = isMoving ? passage.goal : scrollY;
            if (event.deltaY > 0 ? from >= end - 2 : from <= 0 || from > end + 2) {
                if (isMoving) event.preventDefault();
                return;
            }
            event.preventDefault();
            const delta = event.deltaY * [1, 33, height][event.deltaMode];
            passage.goal = clamp(from + delta * GAIN, 0, end);
            if (isMoving) return;
            passage.spot = scrollY;
            passage.speed = 0;
            passage.last = performance.now();
            passage.frame = requestAnimationFrame(walk);
        };
        // Teclado, clique ou toque interrompem o embalo na hora.
        const letGo = () => {
            cancelAnimationFrame(passage.frame);
            passage.frame = 0;
        };
        ["keydown", "pointerdown", "touchstart"].forEach((name) => addEventListener(name, letGo, { passive: true }));
        // Só neste trecho a página espera pelo script para rolar.
        const watchPassage = () => {
            const isOn = scrollY <= passageEnd() + 2;
            if (isOn === passage.isOn) return;
            passage.isOn = isOn;
            if (isOn) addEventListener("wheel", onWheel, { passive: false });
            else removeEventListener("wheel", onWheel);
        };
        addEventListener("scroll", watchPassage, { passive: true });
        watchPassage();

        /* ---------- Ciclo ---------- */
        let last = 0;
        let slow = 0;
        let heavy = 0;
        let frame = 0;
        const quit = () => {
            cancelAnimationFrame(frame);
            cancelAnimationFrame(passage.frame);
            removeEventListener("scroll", watchPassage);
            removeEventListener("wheel", onWheel);
            opening.style.removeProperty("--away");
            const before = find("#solucoes").getBoundingClientRect().top;
            root.classList.remove("has-stage", "stage-on");
            const after = find("#solucoes").getBoundingClientRect().top;
            if (scrollY > height) scrollBy({ top: after - before, behavior: "instant" });
            canvas.remove();
            renderer.dispose();
        };
        const tick = (now) => {
            frame = requestAnimationFrame(tick);
            const passed = Math.min((now - last) / 1000, 0.1);
            const real = now - last;
            last = now;
            if (root.classList.contains("film-on") && !find(".film.is-leaving")) return;
            const isStill = root.classList.contains("is-still");
            if (!isStill) time += passed;
            hit += passed;
            pointer.tiltX = follow(pointer.tiltX, isStill ? 0 : pointer.y, 4, passed);
            pointer.tiltY = follow(pointer.tiltY, isStill ? 0 : pointer.x, 4, passed);
            if (!render(passed)) return;

            slow = real > 26 ? slow + 1 : Math.max(0, slow - 1);
            heavy = real > 90 ? heavy + 1 : Math.max(0, heavy - 1);
            if (heavy > 24) quit();
            else if (slow > 24 && ratio > 0.8) {
                ratio = Math.max(0.8, ratio * 0.78);
                slow = 0;
                resize();
            }
        };

        addEventListener("pointermove", (event) => {
            if (event.pointerType === "touch") return;
            pointer.x = (event.clientX / width) * 2 - 1;
            pointer.y = (event.clientY / height) * 2 - 1;
            const box = mark.getBoundingClientRect();
            pointer.isInside = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom && !event.target.closest?.("a, button, .shelf, .header");
        }, { passive: true });
        document.documentElement.addEventListener("pointerleave", () => {
            pointer.x = 0;
            pointer.y = 0;
            pointer.isInside = false;
        });
        // Tocar no símbolo solta as peças, e elas voltam a se encaixar.
        mark.addEventListener("pointerdown", () => {
            gap = 0.9;
            setTimeout(strike, 330);
        });
        addEventListener("resize", resize);
        reducedMotion.addEventListener("change", ({ matches }) => {
            if (matches) quit();
        });

        const start = async () => {
            resize();
            hideCards();
            reveal(1, 1, 1);
            renderer.render(scene, camera);
            await renderer.compileAsync(scene, camera);
            render(0);
            root.classList.add("stage-on");
            last = performance.now();
            frame = requestAnimationFrame(tick);
        };
        return start().catch(quit);
    };

    const begin = () =>
        loadKit()
            .then(build)
            .catch(() => root.classList.remove("has-stage", "stage-on"));

    // O filme tem prioridade: o palco entra quando ele termina, com o símbolo no mesmo lugar.
    if (root.classList.contains("film-on")) document.addEventListener("film:end", begin, { once: true });
    else begin();
})();

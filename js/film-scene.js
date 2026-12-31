"use strict";

/* =========================================================
   FILME DA MARCA, CENA 3D
   Um plano só, sem cortes: arquivos soltos, a corrente que os puxa, o símbolo
   que nasce dela, o encaixe, a operação em ordem e a assinatura.
   Tudo é função do tempo: render(t) desenha sempre o mesmo quadro para o mesmo t.
========================================================= */
window.createFilmScene = (canvas, { wordmark }) => {
    const {
        T3, UNIT, OFFSET, NOISE, small,
        clamp, mix, step, out, random, between,
        renderer, scene, camera, spark,
        solid, forming,
        logo, blue, silver, circuits, flow,
        makeDecks, glyphTexture,
    } = window.createBrandKit(canvas);
    const HIT = 6.7;
    const END = 15.6;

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

    const COLS = 16;
    const ROWS = 8;
    const PER = Math.ceil((COLS * ROWS) / 6);
    const decks = makeDecks(PER);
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

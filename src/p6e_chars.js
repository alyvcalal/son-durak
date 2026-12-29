
/* ===================== 14. KARAKTER GÖRSELİ (tek InstancedMesh, GPU iskelet, dirsek/diz eklemli) ===================== */
// Zombiler ve insanlar (oyuncu dahil) aynı iskeleti kullanır; her tür TEK draw call.
// Parçalar: 0 gövde · 1 baş · 2/3 üst kol (sağ/sol) · 4/5 uyluk · 6 kalça · 7 göğüste tutulan tüfek
//           9/10 ön kol · 11/12 baldır+bot · 13 sağ elde eşya · 14 göğüs önünde eşya (kitap/saz/bebek) · 15 sol elde fener
// aInfo = (parça, renk türü, seçim türü, seçim değeri)
//   renk türü: 0 sabit · 1 mont (instanceColor) · 2 aksesuar (iCol3) · 3 ten · 4 saç (iCol2) · 5 koyu mont
//   seçim: 0 her zaman · 1 şapka=değer · 2 eldeki eşya=değer · 3 sakal · 4 kaynak maskesi · 5 saç · 6 sırt çantası · 7 fener
// Pozlar: 0 zombi · 1 tüfekli · 2 silahsız yürüyüş/koşu · 3 oturma · 4 diz çöküp nişan · 5 kaynak · 6 kitap okuma
//         7 balta (savuruş/odun kesme) · 8 ateşte el ısıtma · 9 uyku · 10 tabanca · 11 bebek taşıma · 12 saz çalma
//         13 yaralı/yerde · 14 çömelme · 15 oturup bebek tutma
const CHAR_GLSL = `
  attribute vec4 aInfo; attribute vec4 iAnim; attribute vec4 iFx; attribute vec4 iLook; attribute vec4 iCol2; attribute vec4 iCol3;
  mat3 rX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 rZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  mat3 rY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  float gTL,gTR,gSL,gSR,gFL,gFR,gUXL,gUXR,gUZL,gUZR,gUYL,gUYR,gFXL,gFXR,gFYL,gFYR,gHX,gHY,gLean,gTwist,gRoll,gLower,gBob,gLie,gHipY,gHipR,gFootSet;
  void sitLegs(){ gTL=-1.5; gTR=-1.42; gSL=1.45; gSR=1.38; gLower=0.47; gBob=0.0; gHipY=0.0; gHipR=0.0; }
  void kneelLegs(){ gTR=0.12; gSR=1.62; gTL=-1.35; gSL=1.35; gLower=0.43; gBob=0.0; gHipY=0.0; gHipR=0.0; }
  void poseCalc(){
    float ph=iAnim.x, mv=iAnim.y, atk=iAnim.z, sw=iFx.y*6.283, hit=iFx.x; int pose=int(iFx.w+0.5);
    float turn = iAnim.w > 0.01 ? 0.0 : clamp(iFx.z, -1.0, 1.0);
    float m1=min(mv,1.0), run=clamp(mv-1.0,0.0,1.0), A=0.36*m1+0.26*run, s=sin(ph), c=cos(ph), s2=sin(ph*2.0);
    // ---- yürüyüş / koşu: kalça salınımı, karşı gövde dönüşü, dirsek gecikmesi, ayak bileği
    gTL=-s*A; gTR=s*A;
    gSL=m1*(0.06+max(0.0,c)*(0.95+0.7*run)) + run*0.25*max(0.0,s); gSR=m1*(0.06+max(0.0,-c)*(0.95+0.7*run)) + run*0.25*max(0.0,-s);
    gUXL=s*A*(0.85+0.4*run); gUXR=-s*A*(0.85+0.4*run); gUZL=-0.07; gUZR=0.07; gUYL=0.0; gUYR=0.0;
    gFXL=-0.18-run*1.25-max(0.0,sin(ph-0.5))*0.45*A; gFXR=-0.18-run*1.25-max(0.0,-sin(ph-0.5))*0.45*A; gFYL=0.0; gFYR=0.0;
    float breath = sin(ph*0.37 + sw);
    gHX=0.02+0.05*run; gHY=sin(ph*0.11+sw)*0.32*(1.0-m1);
    gLean=0.025+0.04*m1+0.2*run+breath*0.01*(1.0-m1);
    gHipY = s*0.13*m1; gTwist=-s*0.1*m1 - gHipY*0.3; gHipR = c*0.045*m1; gRoll = -gHipR*0.6 + turn*0.1;
    gLower=0.0; gBob=-abs(s)*0.03*m1*(1.0+0.6*run) + (1.0-m1)*breath*0.004; gLie=0.0; gFootSet=0.0;
    // ağırlık aktarımı (dururken)
    if (m1 < 0.05) { float ws = sin(ph*0.23+sw); gHipR = ws*0.03; gTL = -0.02 + ws*0.03; gTR = 0.02 - ws*0.03; gSL = 0.05 + max(0.0, -ws)*0.08; gSR = 0.05 + max(0.0, ws)*0.08; }
    if (pose==0) { // zombi: aksak, sürüklenen adım, sarsak kafa, uzanan kollar
      float lim = iFx.y > 0.45 ? 1.0 : 0.0, zA=0.34*m1+0.18*run;
      gTL=-s*zA*(1.0-0.45*lim); gTR=s*zA; gSL=0.15+max(0.0,c)*0.5*m1*(1.0-0.7*lim); gSR=0.15+max(0.0,-c)*0.55*m1;
      gUXR=-1.2+sin(ph*0.5+sw)*0.18-atk*1.0; gUXL=-1.08+cos(ph*0.47+sw)*0.18-atk*1.0;
      if (iFx.y>0.72) { gUXL=0.15+sin(ph*0.5)*0.18-atk*0.5; gFXL=-0.05; }
      gUZR=0.14; gUZL=-0.14; gFXR=-0.1-atk*0.4+sin(ph*1.3+sw)*0.08; gFXL=-0.18-atk*0.4;
      float jerk = pow(max(0.0, sin(ph*1.7+sw*3.0)), 18.0);
      gHX=0.32+0.12*sin(ph*0.25+sw)+jerk*0.35; gHY=sin(ph*0.31+sw)*0.3 + jerk*0.4; gRoll=sin(ph*0.5+sw)*0.1+lim*0.08*c;
      gLean=0.26+0.16*m1+atk*0.38; gTwist=sin(ph*0.5+sw)*0.12; gHipY = s*0.16*m1; gHipR = c*0.08*m1 + lim*0.05; gBob=-abs(s)*0.045*m1 - lim*max(0.0,c)*0.05;
    } else if (pose==1 || pose==4) { // tüfek göğüste
      if (pose==4) { kneelLegs(); gLean=0.2; } else gLean=0.08+0.06*m1;
      gUXR=-0.95+atk*0.14; gUZR=0.38; gFXR=-1.25; gUXL=-1.28+atk*0.1; gUZL=-0.36; gFXL=-0.85; gTwist=-gHipY*0.8; gHY=0.0;
    } else if (pose==2) { if (iCol2.w>0.5) { gUXL=-0.78; gFXL=-0.82; gUZL=-0.12; } }
    else if (pose==3 || pose==15) {
      sitLegs(); gUXR=-0.55; gUXL=-0.55; gFXR=-0.75; gFXL=-0.75; gUZR=0.14; gUZL=-0.14; gLean=0.2+0.015*breath; gHX=0.05+0.06*sin(ph*0.2+sw); gTwist=0.0; gRoll=0.0;
      if (pose==15) { gUXR=-0.45; gUXL=-0.45; gUZR=0.25; gUZL=-0.25; gFXR=-1.4; gFXL=-1.4; gFYR=0.4; gFYL=-0.4; gHX=0.35; }
    } else if (pose==5) { kneelLegs(); float j=sin(ph*9.0)*0.03;
      gUXR=-1.15+j; gFXR=-0.35; gUZR=0.12; gUXL=-0.92; gFXL=-0.85; gUZL=-0.28; gHX=0.32; gHY=0.0; gLean=0.34; gTwist=0.0; gRoll=0.0;
    } else if (pose==6) { sitLegs(); gUXR=-0.42; gUXL=-0.42; gUZR=0.3; gUZL=-0.3; gFXR=-1.42; gFXL=-1.42; gFYR=0.25; gFYL=-0.25;
      gHX=0.42+0.04*sin(ph*0.15); gHY=sin(ph*0.05)*0.12; gLean=0.14; gTwist=0.0; gRoll=0.0;
    } else if (pose==7) { // balta: hazırlık (kalça döner) → vuruş (ağırlık öne) → toparlanma
      float a1=smoothstep(0.0,0.4,atk), a2=smoothstep(0.4,0.58,atk), a3=smoothstep(0.68,1.0,atk);
      float up=mix(mix(mix(-0.32,-2.8,a1),-0.42,a2),-0.32,a3), carry = 1.0-step(0.001,atk);
      gUXR = mix(up, gUXR*0.4-0.3, carry); gFXR = mix(-0.4*a1*(1.0-a2)-0.1, -0.35, carry);
      gUXL = mix(up+0.3, gUXL, carry); gFXL = mix(-0.6, gFXL, carry); gUZL = mix(-0.45, -0.07, carry); gUZR = mix(0.14, 0.07, carry);
      gTwist = mix(0.45*a1-0.75*a2+0.3*a3, gTwist, carry); gLean = mix(0.04-0.14*a1+0.5*a2-0.36*a3, gLean, carry);
      gHipY = mix(0.2*a1-0.3*a2+0.1*a3, gHipY, carry); gTL = mix(gTL - 0.25*a2, gTL, carry); gSR = mix(gSR + 0.25*a2, gSR, carry); gLower = (1.0-carry)*0.06*a2*(1.0-a3);
      if (iCol2.w>0.5 && carry>0.5) { gUXL=-0.78; gFXL=-0.82; gUZL=-0.12; }
    } else if (pose==8) { sitLegs(); float r=sin(ph*4.0)*0.12;
      gUXR=-1.12; gUXL=-1.12; gUZR=0.28; gUZL=-0.28; gFXR=-0.48+r; gFXL=-0.48-r; gFYR=0.3; gFYL=-0.3; gHX=0.12; gLean=0.28; gTwist=0.0; gRoll=0.0;
    } else if (pose==9) { gTL=-0.06; gTR=0.04; gSL=0.12; gSR=0.2; gUXR=-0.3; gUXL=-0.4; gFXR=-1.25; gFXL=-1.05; gUZR=0.1; gUZL=-0.12;
      gHY=0.45; gHX=-0.1; gLean=sin(ph*0.6)*0.015; gTwist=0.0; gBob=0.0; gLie=1.0; gHipY=0.0; gHipR=0.0; gRoll=0.0;
    } else if (pose==10) { float k=atk;
      gUXR=mix(-0.35,-1.5,k); gFXR=mix(-0.42,0.0,k); gUZR=mix(0.08,0.22,k);
      gUXL=mix(gUXL,-1.32,k); gUZL=mix(gUZL,-0.58,k); gFXL=mix(gFXL,-0.42,k); gTwist=mix(gTwist,0.18,k);
      if (iCol2.w>0.5 && k<0.5) { gUXL=-0.78; gFXL=-0.82; gUZL=-0.12; }
    } else if (pose==11) { gTL*=0.75; gTR*=0.75; gUXR=-0.45; gUXL=-0.45; gUZR=0.25; gUZL=-0.25; gFXR=-1.4; gFXL=-1.4; gFYR=0.4; gFYL=-0.4; gHX=0.3; gTwist=0.0;
    } else if (pose==12) { sitLegs(); gUXL=-0.9; gUZL=0.5; gFXL=-1.0; gUXR=-0.35; gUZR=0.25; gFXR=-1.25+sin(ph*5.0)*0.2;
      gHY=0.28; gHX=0.22+0.05*sin(ph*0.7); gLean=0.16+0.03*sin(ph*0.7); gTwist=0.0; gRoll=0.0;
    } else if (pose==13) { gTL=-0.25; gTR=0.1; gSL=0.7; gSR=0.2; gUXR=-0.2; gUXL=-1.6+sin(ph*0.8)*0.3; gFXL=-0.3; gHY=0.6; gTwist=0.0; gBob=0.0; gLie=1.0; gHipY=0.0; gHipR=0.0; gRoll=0.0;
    } else if (pose==14) { gTL=-0.95-s*A*0.5; gTR=-0.95+s*A*0.5; gSL=1.55; gSR=1.55; gLower=0.32; gLean=0.42; gUXR=-0.45+gUXR*0.3; gUXL=-0.45+gUXL*0.3; gFXR=-0.6; gFXL=-0.6; gHipY*=0.5;
      if (iCol2.w>0.5) { gUXL=-0.9; gFXL=-0.7; }
    }
    // ---- isabet sarsıntısı: gövde geri savrulur, kafa çarpar, kollar açılır
    float hk = hit*hit;
    gLean -= hk*0.55; gHX -= hk*0.5; gUXL -= hk*0.4; gUXR -= hk*0.3; gUZL += hk*0.25; gUZR -= hk*0.25; gTwist += hk*0.25*(iFx.y-0.5); gSL += hk*0.3; gSR += hk*0.3;
    // ---- ölüm: dizler çözülür → gövde düşer → küçük sekme → gevşek uzuvlar
    float die = iAnim.w;
    if (die > 0.001 && gLie < 0.5) {
      float buckle = smoothstep(0.0, 0.3, die) * (1.0 - smoothstep(0.45, 0.9, die)), fall = smoothstep(0.25, 0.85, die);
      gTL = mix(gTL, -0.85, buckle); gTR = mix(gTR, -0.7, buckle); gSL = mix(gSL, 1.45, buckle); gSR = mix(gSR, 1.3, buckle); gLower = mix(gLower, 0.42, buckle);
      gLean += 0.4*buckle; gHX += 0.4*buckle;
      gTL = mix(gTL, -0.18 + (iFx.y-0.5)*0.5, fall); gTR = mix(gTR, 0.1, fall); gSL = mix(gSL, 0.35, fall); gSR = mix(gSR, 0.12 + iFx.y*0.4, fall);
      gUXL = mix(gUXL, -0.6 - iFx.y*1.6, fall); gUXR = mix(gUXR, -0.2 + iFx.y*0.3, fall); gUZL = mix(gUZL, 0.7, fall); gUZR = mix(gUZR, -0.5, fall); gFXL = mix(gFXL, -0.3, fall); gFXR = mix(gFXR, -0.7, fall);
      gHY = mix(gHY, (iFx.y-0.5)*1.4, fall); gHX = mix(gHX, 0.0, fall); gLean = mix(gLean, 0.0, fall); gTwist = mix(gTwist, (iFx.y-0.5)*0.6, fall); gHipY = 0.0; gHipR = 0.0; gRoll = 0.0; gBob = 0.0;
    }
    // ayak bileği: basarken zemine paralel, salınımda burun aşağı
    gFL = -(gTL + gSL) + 0.35*max(0.0, -c)*m1*(1.0-gLie); gFR = -(gTR + gSR) + 0.35*max(0.0, c)*m1*(1.0-gLie);
  }
  bool charVisible(){
    int kind=int(aInfo.z+0.5); float val=aInfo.w;
    if (kind==1) return abs(iLook.x-val)<0.5;
    if (kind==2) return abs(iLook.y-val)<0.5;
    if (kind==3) return iLook.z>0.5;
    if (kind==4) return iLook.w>0.5;
    if (kind==5) { int h=int(iLook.x+0.5); return val<1.5 ? h==0 : (h!=2 && h!=4); }
    if (kind==6) return iCol3.w>0.5;
    if (kind==7) return iCol2.w>0.5;
    return true;
  }
  vec3 zApply(vec3 v, float w){
    if (!charVisible()) return vec3(0.0);
    poseCalc();
    int part=int(aInfo.x+0.5);
    vec3 p=v;
    bool leg = part==4 || part==5 || part==11 || part==12 || part==16 || part==17;
    if (leg) { // ayak (bilek) → baldır (diz) → uyluk (kalça)
      bool L = part==5 || part==12 || part==17; float sx = L ? 0.1 : -0.1;
      vec3 hip=vec3(sx,0.93,0.0), knee=vec3(sx,0.5,0.0), ank=vec3(sx,0.1,0.0);
      if (part>=16) { mat3 RA = rX(L ? gFL : gFR); p = w>0.5 ? RA*(p-ank)+ank : RA*p; }
      if (part>=11) { mat3 RS = rX(L ? gSL : gSR); p = w>0.5 ? RS*(p-knee)+knee : RS*p; }
      mat3 RT = rX(L ? gTL : gTR) * rZ(L ? 0.03 : -0.03);
      p = w>0.5 ? RT*(p-hip)+hip : RT*p;
    }
    if (leg || part==6) { mat3 HP = rY(gHipY) * rZ(gHipR); vec3 wa=vec3(0.0,0.95,0.0); p = w>0.5 ? HP*(p-wa)+wa : HP*p; }
    if (part==2 || part==3 || part==9 || part==10 || part==13 || part==15) {
      bool L = part==3 || part==10 || part==15; float sx = L ? 0.24 : -0.24;
      vec3 sh=vec3(sx,1.47,0.0), el=vec3(L ? 0.25 : -0.25,1.16,0.0);
      if (part>=9) { mat3 RF = rX(L ? gFXL : gFXR) * rY(L ? gFYL : gFYR); p = w>0.5 ? RF*(p-el)+el : RF*p; }
      mat3 RU = rY(L ? gUYL : gUYR) * rZ(L ? gUZL : gUZR) * rX(L ? gUXL : gUXR);
      p = w>0.5 ? RU*(p-sh)+sh : RU*p;
    }
    if (part==1) { mat3 RH = rY(gHY)*rX(gHX - gLean*0.45); vec3 nk=vec3(0.0,1.58,0.0); p = w>0.5 ? RH*(p-nk)+nk : RH*p; }
    if (part<=3 || part==7 || part==9 || part==10 || (part>=13 && part<=15)) {
      mat3 LM = rY(gTwist + gHipY) * rX(gLean) * rZ(gRoll + gHipR); vec3 wa=vec3(0.0,0.95,0.0);
      p = w>0.5 ? LM*(p-wa)+wa : LM*p;
    }
    if (w>0.5) p.y += gBob - gLower;
    // düşüş / yatma
    float die = max(iAnim.w, gLie);
    if (die > 0.001) {
      float fall = gLie > 0.5 ? 1.0 : smoothstep(0.25, 0.85, die), bounce = gLie > 0.5 ? 0.0 : sin(clamp((die-0.85)/0.15,0.0,1.0)*3.14159)*0.07;
      float fd = (gLie > 0.5 || iFx.y > 0.5) ? -1.0 : 1.0, side = (fract(iFx.y*13.7)-0.5)*0.6;
      p = rY(side*fall*0.5) * rZ(side*fall) * rX(fd*1.5*(fall - bounce)) * p;
      if (w>0.5) p.y += fall*0.13 - (gLie > 0.5 ? 0.0 : iFx.z);
    }
    return p;
  }`;
class CharView {
  constructor(scene, max, zombie) {
    this.max = max; this.zombie = zombie; this.views = new Map();
    const geo = this.buildGeo(zombie);
    this.iAnim = new Float32Array(max * 4); this.iFx = new Float32Array(max * 4); this.iLook = new Float32Array(max * 4); this.iCol2 = new Float32Array(max * 4); this.iCol3 = new Float32Array(max * 4);
    const ia = (arr) => new THREE.InstancedBufferAttribute(arr, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iAnim', this.aAnim = ia(this.iAnim)); geo.setAttribute('iFx', this.aFx = ia(this.iFx)); geo.setAttribute('iLook', this.aLook = ia(this.iLook));
    geo.setAttribute('iCol2', this.aCol2 = ia(this.iCol2)); geo.setAttribute('iCol3', this.aCol3 = ia(this.iCol3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = CHAR_GLSL + '\nvarying float vHit;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = zApply(vec3(normal), 0.0);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
        .replace('#include <begin_vertex>', 'vec3 transformed = zApply(vec3(position), 1.0); vHit = iFx.x;')
        .replace('#include <color_vertex>', `vColor = vec3(1.0); vColor *= color;
          int tk = int(aInfo.y + 0.5);
          #ifdef USE_INSTANCING_COLOR
          if (tk == 1) vColor *= instanceColor.rgb; else if (tk == 5) vColor *= instanceColor.rgb * 0.62;
          #endif
          if (tk == 2) vColor *= iCol3.rgb; else if (tk == 4) vColor *= iCol2.rgb; else if (tk == 3) vColor *= 0.82 + 0.3 * fract(iFx.y * 7.31);`);
      sh.fragmentShader = 'varying float vHit;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - vHit * 0.25;');
    };
    mat.customProgramCacheKey = () => 'char3';
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = sh => { sh.vertexShader = CHAR_GLSL + '\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = zApply(vec3(position), 1.0);'); };
    depth.customProgramCacheKey = () => 'chardepth3';
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, _col.set(0xffffff));
    this.mesh.count = 0; scene.add(this.mesh);
    // zombiler eski sivil kıyafetleriyle: solgun, kirli renkler
    this.PAL = [0x6a7480, 0x8a7a40, 0x4a5440, 0x7a3a30, 0x5a5a5a, 0x6a5040, 0x334055, 0x9a9a90, 0x4a3a5a, 0x2e3a2e, 0x7a6a5a].map(c => new THREE.Color(c));
    this.HAIR = [0x2a2018, 0x1a1410, 0x4a3a2a, 0x8a8a84, 0x3a2a1a, 0x5a4a38].map(c => new THREE.Color(c));
    this.ACC = [0x7a2a24, 0x3a4a6a, 0x5a5a3a, 0x8a6a2a, 0x2a2a2a, 0x6a3a5a, 0x3a6a5a].map(c => new THREE.Color(c));
    this.frustum = new THREE.Frustum(); this._pm = new THREE.Matrix4(); this._sph = new THREE.Sphere(new THREE.Vector3(), 1.4);
  }
  buildGeo(Z) { // yumuşak hatlı, katmanlı kıyafetli insan modeli (kapsül uzuvlar, elipsoit gövde)
    const P = new Parts(), part = (id, tint, sel = 0, val = 0) => { P.attrs = { aInfo: [id, tint, sel, val] }; };
    const SKC = Z ? 0x8f9a86 : 0xd2a888, SKD = Z ? 0x5e6a58 : 0xa8806a, PN = Z ? 0x4e4e4c : 0x30333a, PN2 = Z ? 0x3e3e3c : 0x272a30, BT = 0x1e1a16, GL = 0x26221e, BLD = 0x3a0806, BLD2 = 0x24060a, WHT = 0xffffff;
    // ---- bacaklar: uyluk, diz, baldır, bot ----
    for (const L of [false, true]) {
      const sx = L ? 0.1 : -0.1, th = L ? 5 : 4, sn = L ? 12 : 11, ft = L ? 17 : 16;
      part(th, 0); P.cap(0.085, 0.3, PN, sx, 0.73, 0.005, 0, 0, 0, 10, 1.0, 1.08); P.ell(0.07, PN2, sx, 0.62, 0.06, 0.7, 0.5, 0.3, 8); // cep
      if (Z) { P.ell(0.06, BLD, sx + 0.04, 0.66, 0.075, 0.8, 1.4, 0.3, 8); P.ell(0.05, 0x5a5a52, sx - 0.02, 0.56, 0.08, 1.2, 0.8, 0.3, 8); }
      part(sn, 0); P.ell(0.074, PN, sx, 0.505, 0.012, 1, 0.9, 1.05, 10); P.cap(0.068, 0.28, PN, sx, 0.31, 0.0, 0, 0, 0, 10, 1.0, 1.05);
      P.ecyl(0.074, 0.078, 0.11, 0x2c2622, sx, 0.165, 0.0, 1, 1.05, 12); // bot konçu
      part(ft, 0); P.cap(0.062, 0.15, BT, sx, 0.075, 0.055, Math.PI / 2, 0, 0, 10, 1.25, 1); P.box(0.135, 0.032, 0.3, 0x121010, sx, 0.016, 0.05); P.ell(0.06, BT, sx, 0.085, 0.16, 1.15, 0.75, 0.9, 8);
      P.box(0.1, 0.015, 0.1, 0x55504a, sx, 0.12, 0.11, 0, -0.5); // bağcık
    }
    // ---- kalça + kemer ----
    part(6, 0); P.ell(0.19, PN, 0, 0.95, 0, 1.0, 0.6, 0.76, 12);
    part(0, 0); P.torus(0.17, 0.022, 0x2a2018, 0, 1.055, 0, 0, 1.08, 0.78); P.box(0.055, 0.04, 0.02, 0x9a9080, 0, 1.055, 0.135);
    if (!Z) { P.ell(0.05, 0x3a3020, -0.17, 1.0, 0.07, 1, 1.1, 0.8, 8); P.ecyl(0.035, 0.035, 0.13, 0x4a4a3a, 0.19, 0.99, 0.0, 1, 1, 8); }
    // ---- gövde: kalın kışlık parka (göğüs, karın, etek, yaka, cepler, fermuar, kapitone dikiş) ----
    part(0, 1); P.ell(0.2, WHT, 0, 1.34, 0.0, 1.16, 1.25, 0.74, 14); P.ell(0.19, WHT, 0, 1.15, 0.01, 1.1, 0.95, 0.78, 14); P.ecyl(0.205, 0.235, 0.3, WHT, 0, 0.98, 0.0, 1, 0.74, 16);
    part(0, 5); P.box(0.016, 0.62, 0.01, WHT, 0, 1.2, 0.152); P.ell(0.065, WHT, -0.115, 1.02, 0.15, 1, 0.8, 0.25, 8); P.ell(0.065, WHT, 0.115, 1.02, 0.15, 1, 0.8, 0.25, 8);
    P.box(0.1, 0.06, 0.02, WHT, 0.11, 1.41, 0.138); for (const y of [1.25, 1.12]) P.torus(0.195, 0.006, WHT, 0, y, 0.005, 0, 1.12, 0.78); // kapitone dikişler
    P.ecyl(0.13, 0.155, 0.1, WHT, 0, 1.56, -0.01, 1, 0.85, 14); // yaka
    if (Z) { part(0, 0); P.ell(0.09, BLD, -0.06, 1.28, 0.13, 1.1, 1.4, 0.3, 10); P.ell(0.06, BLD2, 0.11, 1.45, 0.12, 1, 0.8, 0.3, 8); P.ell(0.08, 0x2a2a28, 0.08, 1.2, -0.13, 1.2, 1, 0.3, 8); P.ell(0.05, BLD, -0.1, 0.96, 0.15, 1.2, 0.7, 0.3, 8); P.ell(0.035, 0xe0d8c8, 0.04, 1.36, 0.14, 1.5, 0.3, 0.3, 6); }
    else { part(0, 2); P.torus(0.1, 0.042, WHT, 0, 1.545, 0.01, 0, 1.05, 1.0); P.cap(0.032, 0.18, WHT, 0.07, 1.42, 0.13, 0.15, 0, 0.05, 8, 1.3, 0.6); }
    part(0, 3); P.ecyl(0.052, 0.058, 0.09, SKC, 0, 1.6, 0.005, 1, 1, 10);
    if (!Z) { // sırt çantası: yuvarlak hatlı gövde, kapak, yan cep, uyku tulumu, askılar
      part(0, 0, 6); P.ell(0.19, 0x4a4838, 0, 1.31, -0.215, 0.9, 1.15, 0.48, 12); P.ell(0.17, 0x3e3c2e, 0, 1.47, -0.205, 0.95, 0.4, 0.55, 10); P.ell(0.09, 0x3e3c2e, 0, 1.18, -0.3, 1.2, 0.8, 0.45, 8);
      P.ell(0.06, 0x3e3c2e, 0.17, 1.26, -0.21, 0.6, 1.2, 0.9, 8); P.ecyl(0.075, 0.075, 0.38, 0x5a4a38, 0, 1.58, -0.22, 1, 1, 12, 0, 0, Math.PI / 2); P.torus(0.078, 0.008, 0x2a2a24, 0.12, 1.58, -0.22, Math.PI / 2, 1, 1); P.torus(0.078, 0.008, 0x2a2a24, -0.12, 1.58, -0.22, Math.PI / 2, 1, 1);
      P.box(0.04, 0.34, 0.02, 0x2a2a24, 0.11, 1.36, 0.15, 0, -0.08); P.box(0.04, 0.34, 0.02, 0x2a2a24, -0.11, 1.36, 0.15, 0, -0.08);
    }
    // ---- baş: kafatası, çene, elmacık, burun, göz çukurları, kulaklar ----
    part(1, 3); P.ell(0.106, SKC, 0, 1.718, 0.0, 0.93, 1.08, 1.0, 16); P.ell(0.074, SKC, 0, 1.652, 0.035, 1.0, 0.72, 0.95, 12);
    P.ell(0.024, SKC, 0, 1.7, 0.1, 0.75, 1.15, 1.2, 8); P.ell(0.03, SKC, 0.048, 1.69, 0.075, 1.0, 0.7, 0.6, 8); P.ell(0.03, SKC, -0.048, 1.69, 0.075, 1.0, 0.7, 0.6, 8);
    P.ell(0.026, SKC, 0.1, 1.71, -0.005, 0.5, 1.0, 0.75, 8); P.ell(0.026, SKC, -0.1, 1.71, -0.005, 0.5, 1.0, 0.75, 8);
    part(1, 0);
    for (const ex of [-0.037, 0.037]) { P.ell(0.026, Z ? 0x3a4234 : SKD, ex, 1.728, 0.083, 1.0, 0.55, 0.45, 8); P.ell(0.012, Z ? 0xb8b8a0 : 0xeeeae2, ex, 1.726, 0.091, 1.2, 0.8, 0.5, 6); P.ell(0.0065, Z ? 0x6a5a30 : 0x241a12, ex, 1.726, 0.097, 1, 1, 0.5, 6); }
    P.box(0.045, 0.009, 0.012, Z ? 0x2a0805 : 0x7a4a40, 0, 1.652, 0.104); // ağız
    if (Z) { P.ell(0.03, 0x1a0404, 0, 1.648, 0.1, 1.2, 0.6, 0.4, 8); P.ell(0.03, BLD, 0.045, 1.67, 0.09, 1, 1.4, 0.4, 8); P.ell(0.025, BLD2, -0.03, 1.6, 0.08, 1.4, 1.2, 0.4, 8); }
    part(1, 4); P.box(0.042, 0.01, 0.012, WHT, -0.037, 1.752, 0.095, 0, 0, 0.12); P.box(0.042, 0.01, 0.012, WHT, 0.037, 1.752, 0.095, 0, 0, -0.12); // kaşlar
    part(1, 4, 5, 1); P.ell(0.112, WHT, 0, 1.748, -0.012, 0.97, 0.82, 1.06, 14); // saç
    part(1, 4, 5, 2); P.ell(0.1, WHT, 0, 1.69, -0.06, 0.98, 0.75, 0.75, 12); P.ell(0.025, WHT, 0.095, 1.72, 0.03, 0.5, 1.6, 1.0, 6); P.ell(0.025, WHT, -0.095, 1.72, 0.03, 0.5, 1.6, 1.0, 6);
    part(1, 4, 3); P.ell(0.078, WHT, 0, 1.64, 0.05, 1.05, 0.85, 0.75, 12); P.cap(0.012, 0.06, WHT, 0, 1.672, 0.103, 0, 0, Math.PI / 2, 6); // sakal + bıyık
    // şapkalar: 1 bere · 2 kapüşon · 3 kasket · 4 başörtüsü · 5 takke
    part(1, 2, 1, 1); P.ell(0.118, WHT, 0, 1.772, -0.006, 1.0, 0.86, 1.05, 14); P.torus(0.106, 0.022, WHT, 0, 1.738, -0.006, 0, 1.0, 1.04); P.ell(0.034, WHT, 0, 1.87, -0.012, 1, 0.9, 1, 8);
    part(1, 1, 1, 2); P.shell(0.15, WHT, 0, 1.72, -0.035, 2.3, 1.0, 1.08, 1.08); P.ecyl(0.17, 0.2, 0.12, WHT, 0, 1.57, -0.09, 1.0, 0.7, 14);
    part(1, 0, 1, 2); P.torus(0.118, 0.022, 0xb8ac98, 0, 1.735, 0.06, -1.25, 1.0, 1.0); // kürk kenar
    part(1, 2, 1, 3); P.ecyl(0.12, 0.114, 0.065, WHT, 0, 1.795, -0.005, 1.04, 1.06, 16); P.ell(0.1, WHT, 0, 1.84, 0.0, 1.15, 0.3, 1.2, 12); P.ell(0.085, WHT, 0, 1.785, 0.115, 1.2, 0.15, 0.65, 10);
    part(1, 2, 1, 4); P.shell(0.135, WHT, 0, 1.73, -0.02, 2.0, 1.02, 1.1, 1.06); P.ell(0.11, WHT, 0, 1.58, -0.09, 1.05, 1.3, 0.6, 12); P.ell(0.04, WHT, 0, 1.6, 0.075, 1.2, 0.9, 0.9, 8);
    part(1, 0, 1, 5); P.ecyl(0.098, 0.103, 0.05, 0xe8e6dc, 0, 1.815, 0, 1, 1.04, 14); P.ell(0.098, 0xe8e6dc, 0, 1.838, 0, 1, 0.2, 1.04, 12);
    if (!Z) { part(1, 0, 4); P.ell(0.13, 0x2a2c2e, 0, 1.71, 0.1, 1.0, 1.15, 0.55, 12); P.box(0.13, 0.045, 0.02, 0x0e3a1e, 0, 1.735, 0.168); P.torus(0.12, 0.012, 0x1a1a1a, 0, 1.79, 0, 0, 1, 1); }
    // ---- kollar: omuz, üst kol, dirsek, ön kol, manşet, eldiven ----
    for (const L of [false, true]) {
      const sx = L ? 0.25 : -0.25, up = L ? 3 : 2, fo = L ? 10 : 9, sg = L ? 1 : -1;
      part(up, 1); P.ell(0.098, WHT, sx * 0.94, 1.445, 0, 1.0, 0.95, 1.0, 12); P.cap(0.068, 0.22, WHT, sx, 1.3, 0, 0, 0, sg * 0.04, 10, 1.0, 1.05);
      if (Z) { part(up, 0); P.ell(0.045, BLD, sx, 1.3, 0.06, 1, 1.5, 0.4, 6); }
      part(fo, 1); P.ell(0.064, WHT, sx, 1.16, 0, 1, 0.9, 1, 10); P.cap(0.06, 0.19, WHT, sx, 1.02, 0, 0, 0, 0, 10, 1.0, 1.05);
      part(fo, 5); P.ecyl(0.066, 0.062, 0.05, WHT, sx, 0.9, 0, 1, 1.05, 12);
      if (Z) { part(fo, 3); P.ell(0.044, SKC, sx, 0.84, 0.01, 0.9, 1.35, 1.0, 10); P.cap(0.011, 0.06, SKD, sx + sg * 0.025, 0.77, 0.03, 0.2, 0, 0, 6); P.cap(0.011, 0.06, SKD, sx, 0.765, 0.035, 0.25, 0, 0, 6); P.cap(0.011, 0.06, SKD, sx - sg * 0.025, 0.77, 0.03, 0.2, 0, 0, 6); }
      else { part(fo, 0); P.ell(0.047, GL, sx, 0.84, 0.012, 0.9, 1.25, 1.05, 10); P.cap(0.014, 0.04, GL, sx - sg * 0.035, 0.85, 0.045, 0.3, 0, sg * 0.4, 6); }
    }
    if (!Z) {
      // ---- sağ elde: 2 balta · 5 kaynak torcu · 8 tabanca (ön kol ekseninde, elden aşağı) ----
      part(13, 0, 2, 2); P.ecyl(0.017, 0.021, 0.74, 0x6a4a2a, -0.25, 0.55, 0.03, 1, 1, 8); P.box(0.04, 0.09, 0.16, 0x4a4e52, -0.25, 0.21, 0.09); P.box(0.028, 0.12, 0.05, 0xb4b8bc, -0.25, 0.21, 0.19); P.box(0.045, 0.05, 0.05, 0x2a2a2a, -0.25, 0.21, 0.0); P.ecyl(0.022, 0.022, 0.1, 0x2a2018, -0.25, 0.84, 0.03, 1, 1, 8);
      part(13, 0, 2, 5); P.ecyl(0.022, 0.022, 0.22, 0x3a3a3a, -0.25, 0.75, 0.04, 1, 1, 10); P.ecyl(0.011, 0.016, 0.07, 0xb08040, -0.25, 0.61, 0.05, 1, 1, 8); P.cap(0.012, 0.45, 0x1a1a1a, -0.25, 0.95, -0.12, 0.8, 0, 0, 5);
      part(13, 0, 2, 8); P.box(0.034, 0.09, 0.05, 0x1e1e20, -0.25, 0.8, 0.03, 0, 0.25); P.box(0.034, 0.17, 0.04, 0x2c2c2e, -0.25, 0.71, 0.07);
      // ---- göğüste tüfek / pompalı ----
      part(7, 0, 2, 1); P.box(0.05, 0.07, 0.6, 0x1e2022, -0.02, 1.25, 0.36); P.box(0.055, 0.12, 0.3, 0x5a3a20, -0.02, 1.2, 0.0); P.box(0.05, 0.075, 0.22, 0x6a4626, -0.02, 1.22, 0.24); P.ecyl(0.02, 0.02, 0.12, 0x2a2a2a, -0.02, 1.32, 0.3, 1, 1, 8, Math.PI / 2); P.ecyl(0.012, 0.012, 0.32, 0x1e2022, -0.02, 1.27, 0.78, 1, 1, 8, Math.PI / 2);
      part(7, 0, 2, 9); P.box(0.055, 0.07, 0.5, 0x1e2022, -0.02, 1.25, 0.32); P.box(0.06, 0.12, 0.28, 0x4a3020, -0.02, 1.2, 0.0); P.ecyl(0.03, 0.03, 0.16, 0x5a3a22, -0.02, 1.21, 0.4, 1, 1, 8, Math.PI / 2); P.ecyl(0.02, 0.02, 0.26, 0x1e2022, -0.02, 1.28, 0.62, 1, 1, 8, Math.PI / 2);
      // ---- göğüs önünde: 4 kitap · 6 saz · 7 bebek ----
      part(14, 0, 2, 4); P.box(0.22, 0.02, 0.16, 0xe8e0c8, 0, 1.16, 0.31, 0, -0.75, 0); P.box(0.23, 0.012, 0.17, 0x6a2a20, 0, 1.15, 0.31, 0, -0.75, 0);
      part(14, 0, 2, 6); P.ell(0.12, 0x8a5a2a, -0.06, 1.12, 0.22, 1.0, 0.45, 1.35, 12); P.box(0.11, 0.012, 0.15, 0xb08a5a, -0.06, 1.17, 0.22); P.box(0.035, 0.03, 0.62, 0x5a3a1a, 0.18, 1.3, 0.2, 0, Math.PI / 2 - 0.55, 0);
      part(14, 0, 2, 7); P.ell(0.12, 0xe0c8d0, 0, 1.24, 0.22, 1.25, 0.75, 0.9, 12); P.ell(0.058, 0xe8c4a4, 0.12, 1.28, 0.24, 1, 1, 1, 10); P.ell(0.07, 0xf0e0e8, 0.13, 1.3, 0.22, 1, 1, 1, 10);
      // ---- sol elde fener ----
      part(15, 0, 7); P.ecyl(0.022, 0.022, 0.16, 0x2a2a2a, 0.25, 0.79, 0.03, 1, 1, 10); P.ecyl(0.03, 0.026, 0.03, 0xfff0c0, 0.25, 0.7, 0.03, 1, 1, 10);
    }
    P.attrs = null;
    return P.build();
  }
  flash(id) { const v = this.views.get(id); if (v) v.hit = 1; }
  reset() { this.views.clear(); this.mesh.count = 0; }
  beginFrame(camera) { this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this._pm); this.n = 0; }
  visible(x, y, z) { this._sph.center.set(x, y + 0.9, z); return this.frustum.intersectsSphere(this._sph); }
  push(x, y, zz, ang, sx, sy, anim, fx, look, col2, col3, color) {
    if (this.n >= this.max) return; const i = this.n++, j = i * 4;
    _q.setFromAxisAngle(UP, ang); _m4.compose(_v.set(x, y, zz), _q, _sv.set(sx, sy, sx)); this.mesh.setMatrixAt(i, _m4);
    this.iAnim.set(anim, j); this.iFx.set(fx, j); this.iLook.set(look, j);
    this.iCol2[j] = col2[0]; this.iCol2[j + 1] = col2[1]; this.iCol2[j + 2] = col2[2]; this.iCol2[j + 3] = col2[3];
    this.iCol3[j] = col3[0]; this.iCol3[j + 1] = col3[1]; this.iCol3[j + 2] = col3[2]; this.iCol3[j + 3] = col3[3];
    this.mesh.setColorAt(i, color);
  }
  endFrame() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.aAnim.needsUpdate = true; this.aFx.needsUpdate = true; this.aLook.needsUpdate = true; this.aCol2.needsUpdate = true; this.aCol3.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  view(id) { let v = this.views.get(id); if (!v) { v = { phase: Math.random() * 10, hit: 0, die: 0, seen: 0, aim: 0, work: 0 }; this.views.set(id, v); } return v; }
  hiddenByFloor(e, pl) { return pl && e.inside >= 0 && e.inside === pl.inside && e.floor > pl.floor; }
  col(c) { return [c.r, c.g, c.b]; }
  updateZombies(dt, zombies, alpha, groundY, pl, t) {
    let alive = 0;
    for (const z of zombies) {
      if (z.alive) alive++;
      const x = lerp(z.prevX, z.x, alpha), zz = lerp(z.prevZ, z.z, alpha);
      if (this.hiddenByFloor(z, pl)) continue;
      const y = groundY(x, zz, z.inside, z.y, z.inVeh);
      if (!this.visible(x, y, zz)) continue;
      const v = this.view(z.id); v.seen = t;
      const spd = z.speedNow;
      v.phase += spd * dt * Math.PI / (z.runner ? 0.78 : 0.5) + dt * 0.4;
      v.hit = Math.max(0, v.hit - dt * 6);
      if (!z.alive) v.die = Math.min(1, v.die + dt / 1.05); else v.die = 0;
      const dieE = v.die;
      const turn = z.alive ? clamp(angDiff(z.prevFacing, z.facing) / Math.max(dt, 1e-3) * 0.25, -1, 1) : 0;
      const atk = z.atkT > 0 ? Math.sin(Math.min(1, z.atkT) * Math.PI) : 0;
      const sink = z.alive ? 0 : Math.max(0, z.deadT - (CONFIG.zombie.corpseLife - 5)) * 0.12;
      if (!v.c2) { const k = Math.floor(z.variant * 997); v.c2 = this.col(this.HAIR[k % this.HAIR.length]); v.c3 = this.col(this.ACC[(k >> 2) % this.ACC.length]); v.hat = z.variant < 0.18 ? 1 : z.variant > 0.88 ? 2 : 0; v.color = this.PAL[Math.floor(z.variant * this.PAL.length) % this.PAL.length]; }
      this.push(x, y, zz, lerpAngle(z.prevFacing, z.facing, alpha), z.scale, z.scale * (0.96 + z.variant * 0.08),
        [v.phase, Math.min(1.6, spd / 2.4) + (z.alive ? 0.12 : 0), atk, dieE], [v.hit, z.variant, z.alive ? turn : sink, 0], [v.hat, 0, 0, 0], [v.c2[0], v.c2[1], v.c2[2], 0], [v.c3[0], v.c3[1], v.c3[2], 0], v.color);
    }
    if (this.views.size > zombies.length + 40) { const ids = new Set(zombies.map(z => z.id)); for (const k of this.views.keys()) if (!ids.has(k)) this.views.delete(k); }
    return alive;
  }
  // insanlar: hikâye karakterleri + oyuncu (aynı iskelet, aynı draw call)
  humanLook(h) {
    if (h._lk) return h._lk;
    const L = h.story ? h.story.look : h.look, c = new THREE.Color(L.c), hair = new THREE.Color(L.hair !== undefined ? L.hair : 0x2a2018);
    const acc = new THREE.Color(L.acc !== undefined ? L.acc : this.ACC[(h.id.length * 7 + (L.hat || 0)) % this.ACC.length].getHex());
    if (L.hat === 4) acc.lerp(new THREE.Color(0x9a7a8a), 0.35);
    const sc = typeof L.small === 'number' ? L.small : L.small ? 0.72 : 1;
    h._lk = { color: c, hair: [hair.r, hair.g, hair.b], acc: [acc.r, acc.g, acc.b], hat: L.hat || 0, beard: L.beard ? 1 : 0, sc, old: !!L.old, pack: L.pack !== undefined ? L.pack : (h.story ? !!(h.story.joinable || h.story.armed) : 1) };
    return h._lk;
  }
  updateHumans(dt, humans, alpha, groundY, pl) {
    for (const h of humans) {
      if (h.hidden || h.inVehicle) continue;
      const x = lerp(h.prevX, h.x, alpha), zz = lerp(h.prevZ, h.z, alpha);
      if (this.hiddenByFloor(h, pl)) continue;
      let y = groundY(x, zz, h.inside, h.y, h.inVeh);
      if (!this.visible(x, y, zz)) continue;
      const v = this.view(h.id), spd = h.speedNow || 0, lk = this.humanLook(h), s = h.story;
      v.phase += (spd > 0.15 ? spd * Math.PI / lerp(0.66, 1.12, clamp((spd - 1.5) / 3.5, 0, 1)) : 1.6) * dt;
      v.hit = Math.max(0, v.hit - dt * 4);
      const down = !h.alive || h.downed;
      v.die = down ? Math.min(1, v.die + dt / 0.8) : Math.max(0, v.die - dt * 2);
      const dieE = v.die;
      let pose = 2, held = 0, atk = 0, mask = 0;
      const aiming = h.target && !h.target.isHuman !== undefined && h.target;
      if (h.armed === 'rifle' || h.armed === 'shotgun') { if (h.party || h.hostile || h.target) { pose = h.crouch ? 4 : 1; held = h.armed === 'rifle' ? 1 : 9; atk = h.fireCd > 0.3 && h.target ? 1 : 0; } }
      else if (h.armed === 'pistol') { pose = 10; held = 8; v.aim = damp(v.aim, h.target ? 1 : 0, 8, dt); atk = v.aim; }
      else if (h.armed === 'axe') { pose = 7; held = 2; atk = h.swingT > 0 ? clamp(1 - h.swingT / 0.4, 0, 1) : 0; }
      if (s.held === 'baby') { pose = 11; held = 7; }
      if (h.sit && spd < 0.25 && !h.target) {
        pose = s.held === 'baby' ? 15 : 3; held = s.held === 'baby' ? 7 : 0;
        if (h.working === 'read' || (!h.party && s.held === 'book')) { pose = 6; held = 4; }
        else if (h.working === 'music' || (!h.party && s.held === 'saz')) { pose = 12; held = 6; }
        else if (h.party && h.job === 'rest' && (h.id.length + Math.floor(v.phase * 0.05)) % 3 === 0) pose = 8;
      }
      if (h.working === 'weld') { pose = 5; held = 5; mask = 1; }
      if (down) { pose = 13; held = 0; }
      const flash = h.flashlight && !down && pose !== 3 && pose !== 6 && pose !== 12 && pose !== 5 ? 1 : 0;
      this.push(x, y, zz, lerpAngle(h.prevFacing, h.facing, alpha), lk.sc, lk.sc * (lk.old ? 0.97 : 1), [v.phase, Math.min(1.8, spd / 2.6), atk, down ? dieE : 0], [v.hit, (h.id.length * 0.137) % 1, clamp(angDiff(h.prevFacing, h.facing) / Math.max(dt, 1e-3) * 0.25, -1, 1), pose],
        [lk.hat, held, lk.beard, mask], [lk.hair[0], lk.hair[1], lk.hair[2], flash], [lk.acc[0], lk.acc[1], lk.acc[2], lk.pack ? 1 : 0], lk.color);
      if (h.working === 'weld' && Math.random() < dt * 14) v.spark = true;
    }
  }
  // oyuncu: silah/iş durumuna göre poz
  pushPlayer(dt, p, alpha, groundY, look) {
    if (p.vehicle || p.hidden) return;
    const x = lerp(p.prevX, p.x, alpha), zz = lerp(p.prevZ, p.z, alpha), y = groundY(x, zz, p.inside, p.y, p.inVeh);
    const v = this.view('player'), spd = p.speed || 0, lk = this.humanLook({ id: 'player', look }), t = p.task;
    v.phase += (spd > 0.15 ? spd * Math.PI / lerp(0.66, 1.12, clamp((spd - 1.5) / 3.5, 0, 1)) : 1.6) * dt;
    v.hit = Math.max(0, v.hit - dt * 4);
    v.die = !p.alive ? Math.min(1, v.die + dt / 1.2) : 0;
    let pose = 2, held = 0, atk = 0, mask = 0, die = v.die;
    const W = p.weapon;
    if (W === 'axe') { pose = p.crouch ? 14 : 7; held = 2; atk = p.swingT > 0 ? clamp(1 - p.swingT / 0.38, 0, 1) : 0; }
    else if (W === 'pistol') { pose = p.crouch ? 14 : 10; held = 8; atk = p.reloadT > 0 ? 0.2 : 1; }
    else { pose = p.crouch ? 4 : 1; held = W === 'rifle' ? 1 : 9; atk = p.fireCd > 0.2 ? 1 : 0; if (p.reloadT > 0) atk = 0; }
    if (t) {
      v.work += dt;
      if (t.kind === 'weld') { pose = 5; held = 5; mask = 1; }
      else if (t.kind === 'read') { pose = 6; held = 4; }
      else if (t.kind === 'sleep') { pose = 9; held = 0; }
      else if (t.kind === 'sit') { pose = (Math.floor(v.work / 6) % 2) ? 8 : 3; held = 0; }
      else if (t.kind === 'chop' || t.kind === 'scrap') { pose = 7; held = 2; atk = (v.work * 1.1) % 1; }
      else if (t.kind === 'search' || t.kind === 'refuel' || t.kind === 'repair' || t.kind === 'revive' || t.kind === 'cook' || t.kind === 'boil') { pose = 5; held = 0; }
    } else v.work = 0;
    const flash = p.flashlight && pose !== 9 && pose !== 5 && pose !== 6 ? 1 : 0;
    this.push(x, y, zz, lerpAngle(p.prevFacing, p.facing, alpha), 1, 1, [v.phase, Math.min(1.8, spd / 2.6), atk, die], [v.hit, 0.42, clamp(angDiff(p.prevFacing, p.facing) / Math.max(dt, 1e-3) * 0.25, -1, 1), pose],
      [lk.hat, held, lk.beard, mask], [lk.hair[0], lk.hair[1], lk.hair[2], flash], [lk.acc[0], lk.acc[1], lk.acc[2], 1], lk.color);
  }
  addBodies(bodies, groundY) { // statik cesetler
    for (const b of bodies) {
      const y = groundY(b.x, b.z, -1, 0);
      if (!this.visible(b.x, y, b.z)) continue;
      if (!b._c) { b._c = new THREE.Color(b.kind === 'police' ? 0x2a3550 : [0x6a4a3a, 0x4a5a6a, 0x5a4a5a, 0x3a4a3a][Math.floor(Math.abs(b.x * 7.3)) % 4]); b._h = this.col(this.HAIR[Math.floor(Math.abs(b.z * 3.1)) % this.HAIR.length]); b._a = this.col(this.ACC[Math.floor(Math.abs(b.x + b.z)) % this.ACC.length]); }
      this.push(b.x, y, b.z, b.rot, 1, 1, [0, 0, 0, 1], [0, 0.3, 0.0, 13], [b.kind === 'police' ? 3 : 1, 0, 0, 0], [b._h[0], b._h[1], b._h[2], 0], [b._a[0], b._a[1], b._a[2], 0], b._c);
    }
  }
}

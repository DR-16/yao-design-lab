/* The AI Revolution · how light works on this one page. Import it before anything is drawn.

   Two changes to three.js shaders, both only for lit materials on this page:
   · shadows harden where things touch and go soft with distance, the way a real lamp shade throws them
     (first look how far away the thing in between is, then blur by that much)
   · the lamp makes a pool: full light around a point on the desk, falling off towards the edges

   · light that has to pass through one of the four paper walls comes out in the colour of that wall, like a gel.
     The walls stand on one line, so where their colour falls can be worked out exactly: no noise, soft with distance.
     (a material that defines OWNGEL already knows its colour: the paper scenery right in front of a wall)

   POOL = [centre x, centre z, radius x, radius z,  light outside the pool, tightness, 0, 0]
   GEL  = [hinge z, wall height, on, face height | sun x y z, softness | wall edges x0 x1 x2 x3 | x4, door x, door pitch, door width |
           door height, 0 0 0 | how far each wall is up, in radians | four colours, each with the light behind door 1…4 | light behind door 5, 0 0 0] */

import { THREE } from '../lab/kit.js';

export const POOL = new Float32Array([0, 1.2, 3, 3, 0.12, 1, 0, 0]);
export const SHADE = new Float32Array([0.05, 0.0010, 0, 0]);     // widest search in shadow-map units; smallest blur; 1 = quick shadows, for a picture that gets blurred anyway

export const GEL = new Float32Array(44);
const C = THREE.ShaderChunk;

export function installLight({ phone = false } = {}) {
  if (C.__lamp) return; C.__lamp = true;
  for (const k of ['physical', 'standard']) { THREE.ShaderLib[k].uniforms.uPool = { value: POOL }; THREE.ShaderLib[k].uniforms.uShade = { value: SHADE }; THREE.ShaderLib[k].uniforms.uGel = { value: GEL }; }
  const look = phone ? 7 : 12, taps = phone ? 9 : 16;

  C.shadowmap_pars_vertex = 'varying vec3 vWp;\n' + C.shadowmap_pars_vertex;
  C.worldpos_vertex += `\n#if defined( STANDARD ) && ( defined( USE_ENVMAP ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0 )
	vWp = worldPosition.xyz;
#endif`;

  const from = C.shadowmap_pars_fragment.indexOf('float getShadow('), to = C.shadowmap_pars_fragment.indexOf('vec2 cubeToUV(');
  C.shadowmap_pars_fragment = 'varying vec3 vWp; uniform vec4 uPool[2]; uniform vec4 uShade; uniform vec4 uGel[11];\n' +
    `float lampPool(){ vec2 d=(vWp.xz-uPool[0].xy)/uPool[0].zw; float r=dot(d,d)*uPool[1].y; return mix(uPool[1].x,1.,1./(1.+r*r*1.4+r*.35)); }\n` +
 /* glsl */`
	float band(float x,float a,float b,float w){ return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }
	vec3 gel(){
		vec3 c=vec3(1.); if(uGel[0].z<.5) return c; vec3 L=uGel[1].xyz; float oy=uGel[0].w-vWp.y, oz=uGel[0].x-vWp.z;
		for(int i=0;i<4;i++){ float th=uGel[5][i]; if(th<.03) continue; float s=sin(th), k=cos(th), det=L.y*k+L.z*s; if(abs(det)<.02) continue;
			float t=(oy*k+s*oz)/det, a=(L.y*oz-L.z*oy)/det; if(t<.012) continue; float w=.5*max(t*uGel[1].w,.003), x=vWp.x+t*L.x, x0=uGel[2][i], x1=i<3?uGel[2][i+1]:uGel[3].x, on=band(x,x0,x1,w)*band(a,0.,uGel[0].y,w);
			vec3 tint=uGel[6+i].rgb;
			if(i==3){ float q=(x-uGel[3].y)/uGel[3].z; int n=int(clamp(floor(q),0.,4.)); float m=(q-float(n))*uGel[3].z; tint=mix(tint,vec3(1.,.93,.80)*(n<4?uGel[6+n].w:uGel[10].x),band(m,0.,uGel[3].w,w)*band(a,-.02,uGel[4].x,w)); }      // through an open door comes what is behind it: a lot of light, or none
			c*=mix(vec3(1.),tint,on); }
		return c;
	}
` +
    C.shadowmap_pars_fragment.slice(0, from) + /* glsl */`
	#ifndef SLACK
	#define SLACK 0.
	#endif
	/* four neighbouring pixels each take a quarter of the samples and share the result: smooth, and four times cheaper */
	vec2 share(vec2 v){ vec2 q=.5-mod(floor(gl_FragCoord.xy),2.); v+=dFdx(v)*q.x; v+=dFdy(v)*q.y; return v; }
	float getShadow( sampler2D map, vec2 size, float bias, float widen, vec4 sc ){
		vec3 c=sc.xyz/sc.w, px=dFdx(c), py=dFdy(c);
		float det=px.x*py.y-px.y*py.x; vec2 g=abs(det)>1e-13?vec2(py.y*px.z-px.y*py.z,px.x*py.z-py.x*px.z)/det:vec2(0.); g=clamp(g,-vec2(3.),vec2(3.));   // how the receiving surface tilts, as the lamp sees it
		vec2 odd=mod(floor(gl_FragCoord.xy),2.); float turn=odd.x+odd.y*2.; bool off=c.x<=0.||c.x>=1.||c.y<=0.||c.y>=1.||c.z>=1.;
		c.z+=bias-SLACK; vec2 hit=vec2(0.);
		if(!off&&uShade.z<.5) for(int i=0;i<${look};i++){ float k=float(i)*4.+turn+.5, a=k*2.39996323, l=k/${look * 4}.*uShade.x; vec2 o=vec2(cos(a),sin(a))*l;      // denser in the middle: a pencil is thin
			float d=unpackRGBAToDepth(texture2D(map,c.xy+o)), gap=c.z+dot(g,o)-d; if(gap>.00012&&l<gap*widen*1.25+uShade.y*2.) hit+=vec2(d-dot(g,o),1.); }
		if(uShade.z>.5){ float q=0.; if(!off) for(int i=0;i<4;i++){ float a=float(i)*1.5708+.7; vec2 o=vec2(cos(a),sin(a))*uShade.y*3.; q+=step(c.z+dot(g,o),unpackRGBAToDepth(texture2D(map,c.xy+o)))*.25; } return off?1.:q; }
		hit=share(hit); float r=clamp((c.z-hit.x/max(hit.y,1e-3))*widen,uShade.y,uShade.x), s=1.;
		if(!off&&hit.y>.02){ s=0.; for(int i=0;i<${taps};i++){ float k=float(i)*4.+turn+.5, a=k*2.39996323; vec2 o=vec2(cos(a),sin(a))*sqrt(k/${taps * 4}.)*r; s+=step(c.z+dot(g,o),unpackRGBAToDepth(texture2D(map,c.xy+o))); } s/=${taps}.; }
		return share(vec2(s)).x;
	}
	` + C.shadowmap_pars_fragment.slice(to);

  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		#ifdef USE_SHADOWMAP
		#ifdef OWNGEL
		directLight.color *= lampPool()*OWNGEL;
		#else
		directLight.color *= lampPool()*gel();
		#endif
		#endif`);
}

/* the lamp, as a parallel light whose shadow picture follows the camera without crawling. */
export function makeKey(S, { phone = false } = {}) {
  const RANGE = 9, key = new THREE.DirectionalLight(0xffffff, 1), cam = key.shadow.camera, size = phone ? 1024 : 2048;
  key.castShadow = true; key.shadow.mapSize.set(size, size); cam.near = 0.1; cam.far = RANGE; key.shadow.bias = -0.0007; key.shadow.normalBias = 0.004; S.light(key);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), up = cam.up.set(0, 0, -1), c = new THREE.Vector3(); let was = 0, half0 = 0;      // the picture stands upright on the page, so none of it is spent on desk that nobody sees
  /* x, z: the middle of the part of the desk that needs shadows; a, b: half its width and half its depth. sun points from the desk towards the lamp.
     wide: how wide the lamp shade looks from there, in radians. Wide = soft shadows; from straight above they have to keep the shape of the thing that throws them */
  return { key, fit(x, z, a, b, sun, wide) {
    X.crossVectors(up, sun).normalize(); Y.crossVectors(sun, X);
    const half = Math.max(Math.abs(X.x) * a + Math.abs(X.z) * b, Math.abs(Y.x) * a + Math.abs(Y.z) * b), texel = 2 * half / size; c.set(x, 0, z);
    const u = c.dot(X), v = c.dot(Y); c.addScaledVector(X, Math.round(u / texel) * texel - u).addScaledVector(Y, Math.round(v / texel) * texel - v);
    key.target.position.copy(c); key.position.copy(c).addScaledVector(sun, RANGE * 0.55); key.target.updateMatrixWorld();
    if (half0 !== half) { half0 = half; cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.updateProjectionMatrix(); was = 0; }
    if (was !== wide) { was = wide; key.shadow.radius = wide * RANGE / (2 * half); SHADE[0] = Math.min(0.09, wide * 1.5 / (2 * half)); SHADE[1] = 1.4 / size; }
  } };
}

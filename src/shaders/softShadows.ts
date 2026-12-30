import * as T from "three";

// A small blocker search drives a continuous, sub-texel tent filter.
// Sample texel centres, varying their weights so edges move smoothly.
const filter = `
  vec2 uv = shadowCoord.xy;
  vec2 grid = uv * shadowMapSize - .5;
  vec2 center = floor(grid) + .5;
  vec2 fraction = fract(grid);
  float receiver = shadowCoord.z;
  float blockers = 0.;
  float separation = 0.;
  vec4 innerTaps;
  for(int j=0;j<4;j++){
    vec2 tap=vec2(float(j%2),float(j/2));
    float depth=unpackRGBAToDepth(textureLod(shadowMap,(center+tap)/shadowMapSize,0.));
    innerTaps[j]=step(receiver,depth);
    float gap=max(0.,receiver-depth);
    blockers+=step(.000001,gap);
    separation+=gap;
  }
  float gap=separation/max(blockers,1.);
  // Perspective spotlight depth has a different scale from orthographic sunlight.
  float spread = shadowIsSpot ? gap/max(.001,1.-receiver) : gap*shadowDepthRange;
  float softness = shadowIsSpot ? smoothstep(.01,.45,spread) : smoothstep(.02,5.,spread);
  float width = mix(1.12,shadowRadius,.27+.73*softness);
  float sum=0.,weights=0.;
  for(int y=-1;y<=2;y++){
    for(int x=-1;x<=2;x++){
      vec2 delta=vec2(float(x),float(y))-fraction;
      vec2 tent=max(vec2(0.),vec2(1.)-abs(delta)*.5);
      tent=pow(tent,vec2(2.8/width));
      float weight=tent.x*tent.y;
      vec2 sampleUV=(center+vec2(float(x),float(y)))/shadowMapSize;
      if(x>=0 && x<=1 && y>=0 && y<=1)sum+=weight*innerTaps[x+2*y];
      else sum+=weight*texture2DCompare(shadowMap,sampleUV,receiver);
      weights+=weight;
    }
  }
  shadow=sum/max(.001,weights);
`;

const chunk = T.ShaderChunk.shadowmap_pars_fragment;
const start = chunk.indexOf(
  "#if defined( SHADOWMAP_TYPE_PCF )",
  chunk.indexOf("float getShadow("),
);
const end = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )", start);
const shadows =
  start >= 0 && end > start
    ? "uniform float shadowDepthRange;\n" +
      chunk
        .slice(0, start)
        .replace(
          "shadowCoord.xyz /= shadowCoord.w;",
          "bool shadowIsSpot = shadowCoord.w != 1.0;\n shadowCoord.xyz /= shadowCoord.w;",
        ) +
      "#if defined( SHADOWMAP_TYPE_PCF )\n" +
      filter +
      "\n" +
      chunk.slice(end)
    : chunk;

export function soften(material: T.MeshStandardMaterial, depthRange: number) {
  const previous = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-soft";
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.uniforms.shadowDepthRange = { value: depthRange };
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <shadowmap_pars_fragment>",
      shadows,
    );
  };
}

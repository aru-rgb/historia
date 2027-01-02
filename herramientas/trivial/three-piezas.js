/* Las piezas de three.js que usa herramientas/trivial/mesa3d/mesa3d.js. Para rehacer herramientas/trivial/mesa3d/three/three.js:
   npm i three esbuild && npx esbuild three-piezas.js --bundle --minify --format=esm --outfile=herramientas/trivial/mesa3d/three/three.js */
export {WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Points, Object3D, Vector3, Vector2, Quaternion, Euler, Color, Raycaster, Plane, Matrix4, Fog, DynamicDrawUsage,
  Shape, Path, SplineCurve, CatmullRomCurve3, TubeGeometry, ConeGeometry, ExtrudeGeometry, LatheGeometry, TorusGeometry, RingGeometry, CylinderGeometry, CircleGeometry, PlaneGeometry, BoxGeometry, SphereGeometry, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, PointsMaterial, DirectionalLight, AmbientLight, SpotLight, PointLight,
  Texture, CanvasTexture, TextureLoader, PMREMGenerator, SRGBColorSpace, RepeatWrapping, MirroredRepeatWrapping, ACESFilmicToneMapping, AgXToneMapping, EquirectangularReflectionMapping, PCFShadowMap, PCFSoftShadowMap, CustomBlending, SrcAlphaFactor, OneFactor, ZeroFactor, DoubleSide, BackSide} from "three";
export {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
export {HDRLoader} from "three/examples/jsm/loaders/HDRLoader.js";

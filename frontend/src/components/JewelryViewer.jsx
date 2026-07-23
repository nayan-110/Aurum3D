import React, { useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment, Stage, useGLTF, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'

const getMetalColor = (type) => {
  switch (type) {
    case 'White Gold': return new THREE.Color(0.9, 0.9, 0.95)
    case 'Rose Gold':  return new THREE.Color(1.0, 0.7, 0.65)
    case 'Platinum':   return new THREE.Color(0.85, 0.85, 0.85)
    case 'Silver':     return new THREE.Color(0.95, 0.95, 0.95)
    case 'Yellow Gold':
    default:           return new THREE.Color(1.0, 0.85, 0.4)
  }
}

const getStoneColor = (type) => {
  switch (type) {
    case 'Diamond':  return new THREE.Color(0.9, 0.95, 1.0)
    case 'Ruby':     return new THREE.Color(0.9, 0.1, 0.2)
    case 'Emerald':  return new THREE.Color(0.1, 0.8, 0.3)
    case 'Sapphire': return new THREE.Color(0.1, 0.2, 0.8)
    case 'Amethyst': return new THREE.Color(0.6, 0.2, 0.8)
    default:         return new THREE.Color(1, 1, 1)
  }
}

const getMetalness = (type) => {
  return type === 'Silver' ? 0.9 : 1.0
}

function ModelContainer({ 
  modelUrl, 
  metalType, 
  polish, 
  ringScale, 
  glowIntensity, 
  lightingMode,
  detectedComponents = [],
}) {
  const { scene } = useGLTF(modelUrl)
  const groupRef = useRef()
  // ── FIX #2 & #3: Track reported component IDs to prevent infinite loop ────
  const lastReportedIdsRef = useRef('')

  // ── Deep-clone the scene and classify meshes ──────────────────────────────
  // Memoize on scene + detectedComponents + metalType.
  // We deliberately EXCLUDE onComponentsIdentified from deps — it's a stable
  // setState setter (React guarantees identity stability).
  const sceneData = useMemo(() => {
    // FIX #1: Deep-clone the scene so each mesh has independent geometry
    const clone = scene.clone(true)
    const components = []
    const metalComp = detectedComponents.find(c => c.type === 'metal')
    const metalId = metalComp?.id || 'metal_fallback_main'

    clone.traverse((child) => {
      if (!child.isMesh) return

      // Deep-clone geometry so raycasting BVH is independent per mesh
      child.geometry = child.geometry.clone()
      child.geometry.computeBoundingBox()
      child.geometry.computeBoundsTree?.() // accelerate raycasting if available

      const box = child.geometry.boundingBox
      const size = new THREE.Vector3()
      box.getSize(size)
      const volume = size.x * size.y * size.z

      const meshName = (child.name || '').toLowerCase()
      let type, detectedMaterial, displayName, stableId

      // ── Classification priority ──────────────────────────────────────
      // 1. Mesh name from backend's mesh_splitter (most reliable)
      // 2. detectedComponents from 2D image analysis
      // 3. Volume heuristic (last resort)
      if (meshName.includes('gemstone') || meshName.includes('gem_') || meshName.includes('stone')) {
        type = 'gemstone'
        const gemComps = detectedComponents.filter(c => c.type === 'gemstone')
        const gemIdx = components.filter(c => c.type === 'gemstone').length
        const slot = gemComps[gemIdx] || gemComps[0]
        stableId = slot ? slot.id : `gem_fallback_${gemIdx}`
        detectedMaterial = slot ? slot.detectedMaterial : 'Diamond'
        displayName = slot ? slot.name : `Gemstone #${gemIdx + 1}`
      } else if (meshName.includes('band') || meshName.includes('metal') || meshName.includes('body')) {
        type = 'metal'
        stableId = metalId
        detectedMaterial = metalComp ? metalComp.detectedMaterial : metalType
        displayName = metalComp ? metalComp.name : 'Metal Body'
      } else if (detectedComponents.length > 0) {
        if (volume < 0.05) {
          type = 'gemstone'
          const gemComps = detectedComponents.filter(c => c.type === 'gemstone')
          stableId = gemComps[0]?.id || 'gem_fallback_vol'
          detectedMaterial = gemComps[0]?.detectedMaterial || 'Diamond'
          displayName = gemComps[0]?.name || 'Gemstone'
        } else {
          type = 'metal'
          stableId = metalId
          detectedMaterial = metalComp?.detectedMaterial || metalType
          displayName = metalComp?.name || 'Metal Body'
        }
      } else {
        const gemIdx = components.filter(c => c.type === 'gemstone').length
        type = volume < 0.05 ? 'gemstone' : 'metal'
        stableId = type === 'gemstone' ? `gem_legacy_${gemIdx}` : 'metal_legacy_main'
        detectedMaterial = type === 'gemstone' ? 'Diamond' : metalType
        displayName = type === 'metal' ? 'Metal Body' : `Gemstone #${gemIdx + 1}`
      }

      const id = stableId
      child.userData.componentId      = id
      child.userData.componentType    = type
      child.userData.detectedMaterial = detectedMaterial

      console.log(`[JewelryViewer] Classified mesh "${child.name}": ${displayName} (${id})`)
      components.push({ id, name: displayName, type, volume, detectedMaterial })
    })

    return { clone, identifiedComponents: components }
  }, [scene, detectedComponents, metalType])

  // No component syncing / selection (feature removed)

  const clonedScene = sceneData.clone

  // ── Apply PBR materials based on classification + user overrides ──────────
  useEffect(() => {
    if (!clonedScene) return

    const metalColor  = getMetalColor(metalType)
    const metalness   = getMetalness(metalType)
    const roughness   = polish
    const emissiveStr = glowIntensity * 0.6

    clonedScene.traverse((child) => {
      if (!child.isMesh || !child.geometry) return

      const compId         = child.userData.componentId
      const compType       = child.userData.componentType
      const detectedMat    = child.userData.detectedMaterial
      const effectiveMat   = compType === 'metal' ? metalType : detectedMat

      // Dispose old material to prevent GPU memory leaks
      if (child.material && child.material.dispose) {
        child.material.dispose()
      }

      if (lightingMode === 'Lightning') {
        child.material = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true
        })
      } else if (compType === 'gemstone') {
        const stoneColor = getStoneColor(effectiveMat)
        child.material = new THREE.MeshPhysicalMaterial({
          color:            stoneColor,
          metalness:        0,
          roughness:        0,
          transmission:     0.95,
          thickness:        1.0,
          ior:              2.4,
          envMapIntensity:  3.0,
          emissive:         stoneColor,
          emissiveIntensity: 0.05,
        })
      } else {
        const customColor = getMetalColor(effectiveMat)
        child.material = new THREE.MeshPhysicalMaterial({
          color:              customColor,
          metalness:          effectiveMat === 'Silver' ? 0.9 : metalness,
          roughness:          roughness,
          envMapIntensity:    2.0,
          clearcoat:          0.8,
          clearcoatRoughness: 0.02,
          emissive:           customColor,
          emissiveIntensity:  emissiveStr,
        })
      }
    })
  }, [clonedScene, metalType, polish, glowIntensity, lightingMode])

  return (
    <group 
      ref={groupRef} 
      scale={[ringScale, ringScale, ringScale]}
    >
      <primitive object={clonedScene} />
    </group>
  )
}

export default function JewelryViewer({ 
  modelUrl, 
  metalType, 
  polish, 
  ringScale, 
  glowIntensity, 
  lightingMode,
  detectedComponents = [],
}) {

  const getEnvironment = () => {
    if (lightingMode === 'Studio')    return 'studio'
    if (lightingMode === 'Realistic') return 'city'
    return 'apartment'
  }

  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
      <color attach="background" args={['#0a0c14']} />

      <Environment preset={getEnvironment()} blur={0.5} />

      <ambientLight intensity={lightingMode === 'Studio' ? 1.5 : 0.5} />
      {lightingMode === 'Studio' && (
        <>
          <spotLight position={[5, 10, 5]} intensity={2} angle={0.2} penumbra={1} />
          <spotLight position={[-5, 5, -5]} intensity={1.5} angle={0.2} penumbra={1} color="#ffffff" />
        </>
      )}

      <Stage environment={null} intensity={0.5}>
        <React.Suspense fallback={null}>
          <ModelContainer
            modelUrl={modelUrl}
            metalType={metalType}
            polish={polish}
            ringScale={ringScale}
            glowIntensity={glowIntensity}
            lightingMode={lightingMode}
            detectedComponents={detectedComponents}
          />
        </React.Suspense>
      </Stage>

      <ContactShadows position={[0, -1.5, 0]} opacity={0.4} scale={10} blur={2} far={4} />
      <OrbitControls makeDefault autoRotate={true} autoRotateSpeed={0.5} minPolarAngle={0} maxPolarAngle={Math.PI / 1.5} />
    </Canvas>
  )
}

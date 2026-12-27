// Adapted from doorlessai/explainer-video @ e01d8419b920ccc7f8f8406b6bb21a48ff40942d
// Copyright (c) 2026 Crazy Mei. MIT. See LICENSE in this directory.
import * as THREE from 'three';
export function buildProceduralEnvironment(renderer, preset) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(preset.bgTop);

  // Soft overhead softbox panel
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ color: preset.sunColor, side: THREE.DoubleSide })
  );
  topPanel.position.set(preset.sunPos[0] * 0.6, 14, preset.sunPos[2] * 0.6);
  topPanel.lookAt(0, 0, 0);
  envScene.add(topPanel);

  // Side cool fill bounce card
  const sidePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({ color: preset.rimColor, side: THREE.DoubleSide })
  );
  sidePanel.position.set(-14, 5, -8);
  sidePanel.lookAt(0, 0, 0);
  envScene.add(sidePanel);

  // Ground bounce plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: preset.floorColor, side: THREE.DoubleSide })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -6;
  envScene.add(ground);

  try {
    // The stage owns this render target and releases it on unmount.
    return pmrem.fromScene(envScene, 0.04);
  } finally {
    pmrem.dispose();
    for (const panel of envScene.children) {
      panel.geometry.dispose();
      panel.material.dispose();
    }
  }
}

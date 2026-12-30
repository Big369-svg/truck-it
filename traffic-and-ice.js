// traffic-and-ice.js - BC Hwy 5 AI Traffic, Black Ice Physics & Summit Snow

class TrafficAndIceSystem {
    constructor(scene, world) {
        this.scene = scene;
        this.world = world;
        this.vehicles = [];
        this.icePatches = [];
        this.snowSystem = null;

        this.spawnHighwayTraffic(18);
        this.createBlackIceZones();
        this.createSummitSnow();
    }

    buildTrafficVehicle(isTruck = false, color = 0x3b82f6) {
        const group = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.5 });

        if (isTruck) {
            // AI Semi-Truck
            const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.6, 3.2), bodyMat);
            cab.position.set(0, 1.8, -2);
            group.add(cab);

            const trailer = new THREE.Mesh(
                new THREE.BoxGeometry(2.6, 3.2, 11),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
            );
            trailer.position.set(0, 2.3, 5.5);
            group.add(trailer);
        } else {
            // Passenger SUV / Pickup
            const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 4.4), bodyMat);
            chassis.position.set(0, 0.75, 0);
            group.add(chassis);

            const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.7, 2.2), bodyMat);
            cabin.position.set(0, 1.45, 0.2);
            group.add(cabin);
        }

        // Headlights & Taillights
        const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        const tlMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

        [-0.7, 0.7].forEach(x => {
            const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.1), hlMat);
            hl.position.set(x, 0.85, isTruck ? -3.62 : -2.22);
            group.add(hl);

            const tl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.1), tlMat);
            tl.position.set(x, 0.85, isTruck ? 11.02 : 2.22);
            group.add(tl);
        });

        this.scene.add(group);
        return group;
    }

    spawnHighwayTraffic(count) {
        const colors = [0x2563eb, 0xd97706, 0x059669, 0x64748b, 0xf8fafc, 0x7c3aed];

        for (let i = 0; i < count; i++) {
            const isSouthbound = i % 2 === 0; // Oncoming traffic toward Hope
            const isTruck = Math.random() > 0.65;
            const color = colors[Math.floor(Math.random() * colors.length)];

            const mesh = this.buildTrafficVehicle(isTruck, color);
            const zPos = -150 - Math.random() * 5500;
            const laneX = isSouthbound
                ? (-2.5 - Math.random() * 4.5) // Left lanes (Southbound)
                : (2.5 + Math.random() * 4.5); // Right lanes (Northbound)

            mesh.position.set(laneX, this.world.getElevation(zPos) + 0.2, zPos);
            mesh.rotation.y = isSouthbound ? Math.PI : 0;

            this.vehicles.push({
                mesh,
                isSouthbound,
                isTruck,
                speed: isTruck ? 0.55 + Math.random() * 0.2 : 0.8 + Math.random() * 0.35
            });
        }
    }

    createBlackIceZones() {
        // Glossy translucent ice sheets on high-elevation Coquihalla Summit stretches
        const iceMat = new THREE.MeshStandardMaterial({
            color: 0xbae6fd,
            roughness: 0.08,
            metalness: 0.85,
            transparent: true,
            opacity: 0.52
        });

        for (let z = -300; z > -5800; z -= 140) {
            const y = this.world.getElevation(z);
            if (y > 42) {
                const nextY = this.world.getElevation(z - 40);
                const slope = Math.atan2(nextY - y, 40);

                const patch = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.08, 40), iceMat);
                patch.position.set(0, y + 0.28, z - 20);
                patch.rotation.x = slope;
                this.scene.add(patch);

                this.icePatches.push({ minZ: z - 40, maxZ: z });
            }
        }
    }

    createSummitSnow() {
        const count = 1500;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);

        for (let i = 0; i < count * 3; i += 3) {
            positions[i] = (Math.random() - 0.5) * 160;
            positions[i + 1] = Math.random() * 60;
            positions[i + 2] = (Math.random() - 0.5) * 160;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.8 });
        this.snowSystem = new THREE.Points(geo, mat);
        this.scene.add(this.snowSystem);
    }

    isOnBlackIce(truckZ) {
        return this.icePatches.some(p => truckZ >= p.minZ && truckZ <= p.maxZ);
    }

    checkCollision(truckPos) {
        for (const v of this.vehicles) {
            const dx = Math.abs(truckPos.x - v.mesh.position.x);
            const dz = Math.abs(truckPos.z - v.mesh.position.z);
            const zThreshold = v.isTruck ? 9.5 : 6.0;
            if (dx < 2.3 && dz < zThreshold) {
                return v;
            }
        }
        return null;
    }

    update(dt, truckPos) {
        // Move AI Traffic along Highway 5
        for (const v of this.vehicles) {
            if (v.isSouthbound) {
                v.mesh.position.z += v.speed;
                if (v.mesh.position.z > truckPos.z + 120) {
                    v.mesh.position.z = truckPos.z - 650 - Math.random() * 300;
                }
            } else {
                v.mesh.position.z -= v.speed;
                if (v.mesh.position.z < truckPos.z - 750) {
                    v.mesh.position.z = truckPos.z + 90 + Math.random() * 150;
                }
            }

            const z = v.mesh.position.z;
            const yNow = this.world.getElevation(z);
            const yAhead = this.world.getElevation(z + (v.isSouthbound ? 2 : -2));
            v.mesh.position.y = yNow + 0.22;
            v.mesh.rotation.x = Math.atan2(yAhead - yNow, 2);
        }

        // Update Snowfall around truck at high elevations
        if (this.snowSystem) {
            const atSummit = truckPos.y > 38;
            this.snowSystem.visible = atSummit;
            if (atSummit) {
                this.snowSystem.position.set(truckPos.x, truckPos.y, truckPos.z);
                const posArr = this.snowSystem.geometry.attributes.position.array;
                for (let i = 1; i < posArr.length; i += 3) {
                    posArr[i] -= dt * 14;
                    if (posArr[i] < -5) posArr[i] = 45;
                }
                this.snowSystem.geometry.attributes.position.needsUpdate = true;
            }
        }
    }
}

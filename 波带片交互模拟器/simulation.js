// simulation.js - 菲涅耳波带片核心计算模块
class FresnelSimulation {
    constructor() {
        this.params = {
            rings: 10,
            focalLength: 100,
            wavelength: 632.8,
            zoneType: 'binary',
            diffOrder: 1,
            polarization: 'unpolarized',
            polarizationAngle: 0,
            temperature: 293,
            pressure: 1.0,
            refractiveIndex: 1.0,
            enableDefects: false,
            defectType: 'random',
            defectDensity: 5,
            enableTurbulence: false,
            turbulenceStrength: 1e-15,
            windSpeed: 5,
            samplePoints: 512,
            normalization: true
        };
    }

    setParams(params) {
        Object.assign(this.params, params);
    }

    // 计算第n个波带的半径 (mm)
    calculateZoneRadius(n) {
        const { wavelength, focalLength } = this.params;
        return Math.sqrt(n * wavelength * focalLength / 1000);
    }

    // 获取最大半径
    getMaxRadius() {
        return this.calculateZoneRadius(this.params.rings);
    }

    // 计算菲涅耳数
    calculateFresnelNumber() {
        const { wavelength, focalLength } = this.params;
        const maxR = this.getMaxRadius();
        return maxR * maxR / (wavelength * focalLength / 1000);
    }

    // 计算数值孔径
    calculateNA() {
        const maxR = this.getMaxRadius();
        const { focalLength } = this.params;
        return maxR / Math.sqrt(maxR * maxR + focalLength * focalLength);
    }

    // 计算理论分辨率
    calculateResolution() {
        const { wavelength } = this.params;
        const NA = this.calculateNA();
        return 0.61 * wavelength / NA / 1000;
    }

    // 计算焦深
    calculateDepthOfFocus() {
        const { wavelength } = this.params;
        const NA = this.calculateNA();
        return wavelength / (NA * NA) / 1000;
    }

    // 计算通光孔径
    calculateAperture() {
        return this.getMaxRadius() * 2;
    }

    // 计算波带总面积
    calculateTotalArea() {
        const maxR = this.getMaxRadius();
        return Math.PI * maxR * maxR;
    }

    // 计算衍射效率
    calculateEfficiency() {
        const { zoneType, rings } = this.params;
        
        let firstOrder = 0;
        let zeroOrder = 0;
        
        switch(zoneType) {
            case 'binary':
                firstOrder = 0.405;
                zeroOrder = 0.25;
                break;
            case 'blazed':
                firstOrder = Math.min(0.95, 0.8 + rings * 0.002);
                zeroOrder = 0.02;
                break;
            case 'amplitude':
                firstOrder = 0.101;
                zeroOrder = 0.5;
                break;
        }
        
        return {
            firstOrderEfficiency: firstOrder,
            zeroOrderTransmittance: zeroOrder,
            theoreticalMax: zoneType === 'blazed' ? 1.0 : 0.405,
            focusingEfficiency: firstOrder * 0.95,
            scatteringLoss: 0.03,
            absorptionLoss: 0.02
        };
    }

    // 计算像差
    calculateAberrations() {
        const { wavelength, focalLength, rings } = this.params;
        const maxR = this.getMaxRadius();
        const sphericalAberration = (maxR * maxR * maxR * maxR) / (24 * focalLength * focalLength * focalLength) / (wavelength / 1000);
        
        return {
            sphericalAberration: Math.min(sphericalAberration, 0.5),
            coma: sphericalAberration * 0.3,
            astigmatism: sphericalAberration * 0.2,
            fieldCurvature: sphericalAberration * 0.15,
            distortion: 0.5,
            wavefrontRMS: sphericalAberration * 0.4
        };
    }

    // 计算焦平面光场分布
    calculateFocalField() {
        const { rings, wavelength, focalLength, samplePoints, zoneType, normalization } = this.params;
        const samples = Math.min(samplePoints, 512);
        const field = [];
        
        const maxR = this.getMaxRadius() * 1000;
        const step = maxR * 4 / samples;
        
        for (let i = 0; i < samples; i++) {
            field[i] = [];
            for (let j = 0; j < samples; j++) {
                const x = (i - samples / 2) * step;
                const y = (j - samples / 2) * step;
                const r = Math.sqrt(x * x + y * y);
                
                let intensity = 0;
                
                for (let n = 1; n <= rings; n++) {
                    const rn = this.calculateZoneRadius(n) * 1000;
                    const rPrev = n > 1 ? this.calculateZoneRadius(n - 1) * 1000 : 0;
                    
                    if (r >= rPrev && r <= rn) {
                        const phase = n * Math.PI;
                        const transmission = zoneType === 'amplitude' && n % 2 === 0 ? 0 : 1;
                        intensity += Math.cos(phase) * transmission;
                    }
                }
                
                intensity = Math.abs(intensity);
                field[i][j] = intensity * intensity;
            }
        }
        
        if (normalization) {
            let maxVal = 0;
            for (let i = 0; i < samples; i++) {
                for (let j = 0; j < samples; j++) {
                    maxVal = Math.max(maxVal, field[i][j]);
                }
            }
            if (maxVal > 0) {
                for (let i = 0; i < samples; i++) {
                    for (let j = 0; j < samples; j++) {
                        field[i][j] /= maxVal;
                    }
                }
            }
        }
        
        return field;
    }

    // 添加缺陷
    applyDefects(field) {
        const { enableDefects, defectType, defectDensity } = this.params;
        if (!enableDefects) return field;
        
        const samples = field.length;
        const defectCount = Math.floor(samples * samples * defectDensity / 100);
        
        for (let i = 0; i < defectCount; i++) {
            const x = Math.floor(Math.random() * samples);
            const y = Math.floor(Math.random() * samples);
            
            switch(defectType) {
                case 'random':
                    field[x][y] *= (0.3 + Math.random() * 0.4);
                    break;
                case 'localized':
                    for (let dx = -2; dx <= 2; dx++) {
                        for (let dy = -2; dy <= 2; dy++) {
                            const nx = x + dx;
                            const ny = y + dy;
                            if (nx >= 0 && nx < samples && ny >= 0 && ny < samples) {
                                field[nx][ny] *= 0.5;
                            }
                        }
                    }
                    break;
                case 'periodic':
                    for (let px = 0; px < samples; px += 5) {
                        for (let py = 0; py < samples; py += 5) {
                            if (px + x % 5 < samples && py + y % 5 < samples) {
                                field[px + x % 5][py + y % 5] *= 0.7;
                            }
                        }
                    }
                    break;
                case 'scratch':
                    const angle = Math.random() * Math.PI;
                    for (let t = -samples; t < samples; t++) {
                        const sx = Math.floor(x + t * Math.cos(angle));
                        const sy = Math.floor(y + t * Math.sin(angle));
                        if (sx >= 0 && sx < samples && sy >= 0 && sy < samples) {
                            field[sx][sy] *= 0.6;
                        }
                    }
                    break;
            }
        }
        
        return field;
    }

    // 添加湍流效果
    applyTurbulence(field) {
        const { enableTurbulence, turbulenceStrength } = this.params;
        if (!enableTurbulence) return field;
        
        const samples = field.length;
        const scale = Math.sqrt(turbulenceStrength * 1e15);
        
        for (let i = 0; i < samples; i++) {
            for (let j = 0; j < samples; j++) {
                const noise = (Math.random() - 0.5) * scale * 0.1;
                field[i][j] *= (1 + noise);
                field[i][j] = Math.max(0, Math.min(1, field[i][j]));
            }
        }
        
        return field;
    }

    // 计算所有参数
    calculateAll(params = null) {
        if (params) {
            this.setParams(params);
        }
        
        return {
            outerRadius: this.getMaxRadius(),
            NA: this.calculateNA(),
            resolution: this.calculateResolution(),
            depthOfFocus: this.calculateDepthOfFocus(),
            aperture: this.calculateAperture(),
            totalArea: this.calculateTotalArea(),
            fresnelNumber: this.calculateFresnelNumber(),
            ...this.calculateEfficiency(),
            ...this.calculateAberrations(),
            focusSpotSize: this.calculateResolution() * 1.5
        };
    }
}

window.FresnelSimulation = FresnelSimulation;
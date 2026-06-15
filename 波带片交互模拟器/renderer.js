// renderer.js - Canvas 2D Rendering Module (无外部依赖)

class FresnelRenderer {
    constructor() {
        this.canvas = document.getElementById('mainCanvas');
        if (!this.canvas) {
            console.error('Canvas element not found!');
            return;
        }
        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) {
            console.error('Failed to get 2D context!');
            return;
        }
        this.currentView = 'zoneplate';
        this.zoom = 1;
        this.pan = { x: 0, y: 0 };
        this.animationId = null;
        this.particles = [];
        this.simulation = new FresnelSimulation();
        this.setupCanvas();
        this.initParticles();
    }

    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        const container = document.getElementById('vizContainer');
        const rect = container.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.displayWidth = rect.width;
        this.displayHeight = rect.height;
    }

    initParticles() {
        for (let i = 0; i < 50; i++) {
            this.particles.push({
                x: Math.random() * 400 - 200,
                y: Math.random() * 300 - 150,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                size: Math.random() * 1.5 + 0.5,
                alpha: Math.random() * 0.4 + 0.1
            });
        }
    }

    setSimulation(simulation) {
        this.simulation = simulation;
    }

    setView(view) {
        this.currentView = view;
    }

    render(data) {
        this.clearCanvas();
        if (this.simulation) {
            this.simulation.setParams(data);
        }
        
        switch (this.currentView) {
            case 'zoneplate':
                this.renderZonePlate(data);
                break;
            case 'spot':
                this.renderSpotPattern(data);
                break;
            case 'crosssection':
                this.renderCrossSection(data);
                break;
            case 'intensity':
                this.renderIntensityCurves(data);
                break;
            case '3d':
                this.render3DLightField(data);
                break;
            case 'raytrace':
                this.renderRayTrace(data);
                break;
        }
        if (this.currentView !== '3d') {
            this.renderParticles();
        }
    }

    clearCanvas() {
        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.displayWidth, this.displayHeight);
    }

    renderZonePlate(data) {
        const { rings, wavelength, focalLength, zoneType } = data;
        const centerX = this.displayWidth / 2 + this.pan.x;
        const centerY = this.displayHeight / 2 + this.pan.y;
        const maxRadius = Math.min(this.displayWidth, this.displayHeight) * 0.4 * this.zoom;

        for (let n = 1; n <= rings; n++) {
            const r = Math.sqrt(n * wavelength * focalLength / 1000) * this.zoom * 2;
            if (r > maxRadius) break;

            let color;
            if (zoneType === 'binary') {
                color = n % 2 === 0 ? 'rgba(0, 212, 255, 0.8)' : 'rgba(124, 58, 237, 0.8)';
            } else if (zoneType === 'blazed') {
                const hue = (n / rings) * 60 + 180;
                color = `hsla(${hue}, 100%, 50%, 0.8)`;
            } else {
                color = n % 2 === 0 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(0, 0, 0, 0.9)';
            }

            this.ctx.beginPath();
            this.ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = Math.max(1, 3 - n * 0.05);
            this.ctx.stroke();

            if (zoneType === 'binary' || zoneType === 'blazed') {
                const rPrev = n > 1 ? Math.sqrt((n-1) * wavelength * focalLength / 1000) * this.zoom * 2 : 0;
                this.ctx.beginPath();
                this.ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
                this.ctx.arc(centerX, centerY, rPrev, 0, Math.PI * 2, true);
                this.ctx.fillStyle = n % 2 === 0 ? 'rgba(0, 212, 255, 0.15)' : 'rgba(124, 58, 237, 0.15)';
                this.ctx.fill();
            }
        }

        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 3, 0, Math.PI * 2);
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fill();

        this.renderGrid(centerX, centerY, maxRadius);
        this.renderRuler(centerX, centerY, maxRadius);
        this.renderLabels(data);
    }

    renderGrid(cx, cy, maxR) {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.ctx.lineWidth = 0.5;
        for (let i = -5; i <= 5; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(cx + i * maxR / 3, cy - maxR);
            this.ctx.lineTo(cx + i * maxR / 3, cy + maxR);
            this.ctx.stroke();

            this.ctx.beginPath();
            this.ctx.moveTo(cx - maxR, cy + i * maxR / 3);
            this.ctx.lineTo(cx + maxR, cy + i * maxR / 3);
            this.ctx.stroke();
        }
    }

    renderRuler(cx, cy, maxR) {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        this.ctx.font = '10px monospace';
        this.ctx.textAlign = 'center';
        for (let r = maxR / 3; r <= maxR; r += maxR / 3) {
            const angle = Math.PI / 4;
            const x = cx + r * Math.cos(angle);
            const y = cy + r * Math.sin(angle);
            this.ctx.fillText(`${(r / this.zoom / 2).toFixed(2)} mm`, x, y);
        }
    }

    renderLabels(data) {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '11px sans-serif';
        this.ctx.textAlign = 'center';
        const labels = [
            `环数: ${data.rings}`,
            `焦距: ${data.focalLength} mm`,
            `波长: ${data.wavelength} nm`,
            `类型: ${data.zoneType === 'binary' ? '二元' : data.zoneType === 'blazed' ? '闪耀' : '振幅'}`
        ];
        labels.forEach((label, i) => {
            this.ctx.fillText(label, this.displayWidth / 2, 25 + i * 18);
        });
    }

    renderSpotPattern(data) {
        const field = this.simulation.calculateFocalField();
        const samples = field.length;
        const size = Math.min(this.displayWidth, this.displayHeight) * 0.8;
        const centerX = this.displayWidth / 2;
        const centerY = this.displayHeight / 2;

        const imageData = this.ctx.createImageData(samples, samples);
        let maxVal = 0;
        for (let i = 0; i < samples; i++) {
            for (let j = 0; j < samples; j++) {
                maxVal = Math.max(maxVal, field[i][j]);
            }
        }

        for (let i = 0; i < samples; i++) {
            for (let j = 0; j < samples; j++) {
                const idx = (i * samples + j) * 4;
                const val = maxVal > 0 ? field[i][j] / maxVal : 0;
                const r = Math.floor(255 * Math.pow(val, 0.4));
                const g = Math.floor(100 * Math.pow(val, 0.3));
                const b = Math.floor(255 * val);
                imageData.data[idx] = r;
                imageData.data[idx + 1] = g;
                imageData.data[idx + 2] = b;
                imageData.data[idx + 3] = 255;
            }
        }

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = samples;
        tempCanvas.height = samples;
        tempCanvas.getContext('2d').putImageData(imageData, 0, 0);
        
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.drawImage(tempCanvas, centerX - size / 2, centerY - size / 2, size, size);

        this.renderSpotProfile(field, centerX, centerY, size);
        this.renderColorBar();
    }

    renderSpotProfile(field, cx, cy, size) {
        const samples = field.length;
        const center = Math.floor(samples / 2);
        const intensities = [];
        for (let i = 0; i < samples; i++) {
            intensities.push(field[i][center]);
        }

        const y = this.displayHeight - 100;
        const width = this.displayWidth - 100;
        const height = 60;

        this.ctx.fillStyle = 'rgba(10, 10, 26, 0.8)';
        this.ctx.fillRect(50, y - 10, width, height + 20);
        this.ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
        this.ctx.strokeRect(50, y - 10, width, height + 20);

        this.ctx.beginPath();
        this.ctx.moveTo(50, y);

        const maxIntensity = Math.max(...intensities);
        for (let i = 0; i < intensities.length; i++) {
            const x = 50 + (i / intensities.length) * width;
            const iy = y - (intensities[i] / maxIntensity) * height;
            this.ctx.lineTo(x, iy);
        }

        this.ctx.strokeStyle = '#00d4ff';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.fillStyle = '#00d4ff';
        this.ctx.font = '10px monospace';
        this.ctx.fillText('焦点剖面', 55, y + 5);
    }

    renderCrossSection(data) {
        const field = this.simulation.calculateFocalField();
        const samples = field.length;
        const center = Math.floor(samples / 2);
        const intensities = [];
        for (let i = 0; i < samples; i++) {
            intensities.push(field[i][center]);
        }

        const centerX = this.displayWidth / 2;
        const centerY = this.displayHeight / 2;
        const lineLength = Math.min(this.displayWidth, this.displayHeight) * 0.8;

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(centerX - lineLength / 2, centerY);
        this.ctx.lineTo(centerX + lineLength / 2, centerY);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.moveTo(centerX, centerY - lineLength / 2);
        this.ctx.lineTo(centerX, centerY + lineLength / 2);
        this.ctx.stroke();

        const gradient = this.ctx.createLinearGradient(centerX - lineLength / 2, centerY, centerX + lineLength / 2, centerY);
        gradient.addColorStop(0, 'rgba(0, 212, 255, 0.8)');
        gradient.addColorStop(0.5, 'rgba(124, 58, 237, 0.8)');
        gradient.addColorStop(1, 'rgba(245, 158, 11, 0.8)');

        this.ctx.beginPath();
        this.ctx.moveTo(centerX - lineLength / 2, centerY);
        const maxIntensity = Math.max(...intensities);
        for (let i = 0; i < intensities.length; i++) {
            const x = centerX - lineLength / 2 + (i / intensities.length) * lineLength;
            const y = centerY - (intensities[i] / maxIntensity) * lineLength / 4;
            this.ctx.lineTo(x, y);
        }
        this.ctx.lineTo(centerX + lineLength / 2, centerY);
        this.ctx.closePath();
        
        this.ctx.fillStyle = gradient;
        this.ctx.globalAlpha = 0.3;
        this.ctx.fill();
        this.ctx.globalAlpha = 1;
        
        this.ctx.strokeStyle = gradient;
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '12px sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('相对位置', centerX, centerY + lineLength / 2 + 30);
        this.ctx.save();
        this.ctx.translate(centerX - lineLength / 2 - 30, centerY);
        this.ctx.rotate(-Math.PI / 2);
        this.ctx.fillText('归一化光强', 0, 0);
        this.ctx.restore();
    }

    renderIntensityCurves(data) {
        const field = this.simulation.calculateFocalField();
        const samples = field.length;
        const center = Math.floor(samples / 2);

        const radial = [];
        for (let r = 0; r < samples / 2; r++) {
            let sum = 0;
            let count = 0;
            for (let theta = 0; theta < 360; theta += 10) {
                const rad = theta * Math.PI / 180;
                const x = Math.floor(center + r * Math.cos(rad));
                const y = Math.floor(center + r * Math.sin(rad));
                if (x < samples && y < samples) {
                    sum += field[x][y];
                    count++;
                }
            }
            radial.push(count > 0 ? sum / count : 0);
        }

        const centerX = this.displayWidth / 2;
        const centerY = this.displayHeight / 2;
        const width = this.displayWidth - 100;
        const height = this.displayHeight - 150;

        const curves = [
            { data: radial, color: '#00d4ff', label: '径向光强' },
            { data: radial.map(v => Math.pow(v, 0.5)), color: '#7c3aed', label: '平方根' },
            { data: radial.map(v => Math.pow(v, 2)), color: '#f59e0b', label: '平方' }
        ];

        curves.forEach((curve, idx) => {
            const yOffset = centerY - height / 2 + idx * (height / 3);

            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
            this.ctx.lineWidth = 0.5;
            this.ctx.beginPath();
            this.ctx.moveTo(centerX - width / 2, yOffset);
            this.ctx.lineTo(centerX + width / 2, yOffset);
            this.ctx.stroke();

            this.ctx.beginPath();
            const maxVal = Math.max(...curve.data);
            for (let i = 0; i < curve.data.length; i++) {
                const x = centerX - width / 2 + (i / curve.data.length) * width;
                const y = yOffset - (curve.data[i] / maxVal) * (height / 6);
                if (i === 0) this.ctx.moveTo(x, y);
                else this.ctx.lineTo(x, y);
            }

            this.ctx.strokeStyle = curve.color;
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

            this.ctx.fillStyle = curve.color;
            this.ctx.fillRect(centerX + width / 2 + 10, yOffset - 8, 12, 12);
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            this.ctx.font = '11px sans-serif';
            this.ctx.fillText(curve.label, centerX + width / 2 + 28, yOffset + 4);
        });

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        this.ctx.font = '12px sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('归一化位置', centerX, centerY + height / 2 + 25);
    }

    render3DLightField(data) {
        const { rings, focalLength } = data;
        const centerX = this.displayWidth / 2;
        const centerY = this.displayHeight / 2;
        const maxR = Math.min(this.displayWidth, this.displayHeight) * 0.3;

        for (let n = 1; n <= rings; n++) {
            const r = Math.sqrt(n * data.wavelength * focalLength / 1000) * 200;
            if (r > maxR) break;
            
            this.ctx.beginPath();
            this.ctx.arc(centerX, centerY + maxR * 0.3, r, 0, Math.PI * 2);
            this.ctx.strokeStyle = n % 2 === 1 ? 'rgba(0, 212, 255, 0.6)' : 'rgba(124, 58, 237, 0.6)';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }

        const rayCount = 12;
        for (let i = 0; i < rayCount; i++) {
            const angle = (i / rayCount) * Math.PI * 2;
            const r = maxR * (0.3 + Math.random() * 0.5);
            const x1 = centerX + Math.cos(angle) * r;
            const y1 = centerY - maxR * 0.5;

            const gradient = this.ctx.createLinearGradient(x1, y1, centerX, centerY + maxR * 0.3);
            gradient.addColorStop(0, 'rgba(0, 212, 255, 0.8)');
            gradient.addColorStop(0.5, 'rgba(124, 58, 237, 0.6)');
            gradient.addColorStop(1, 'rgba(245, 158, 11, 0.4)');

            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(centerX, centerY + maxR * 0.3);
            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 1.5;
            this.ctx.stroke();
        }

        const focusGradient = this.ctx.createRadialGradient(
            centerX, centerY - maxR * 0.5, 0,
            centerX, centerY - maxR * 0.5, 20
        );
        focusGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        focusGradient.addColorStop(0.3, 'rgba(0, 212, 255, 0.8)');
        focusGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY - maxR * 0.5, 20, 0, Math.PI * 2);
        this.ctx.fillStyle = focusGradient;
        this.ctx.fill();

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(centerX, centerY - maxR * 0.5);
        this.ctx.lineTo(centerX, centerY + maxR * 0.5);
        this.ctx.stroke();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '12px sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('3D 光场示意图', centerX, 30);
        this.ctx.fillText(`焦距: ${focalLength} mm`, centerX, this.displayHeight - 30);
    }

    renderRayTrace(data) {
        const { rings, focalLength } = data;
        const centerX = this.displayWidth / 2;
        const centerY = this.displayHeight * 0.7;
        const maxR = Math.min(this.displayWidth, this.displayHeight) * 0.3;

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(centerX - maxR * 1.2, centerY);
        this.ctx.lineTo(centerX + maxR * 1.2, centerY);
        this.ctx.stroke();

        for (let n = 1; n <= rings; n++) {
            const r = Math.sqrt(n * data.wavelength * focalLength / 1000) * 200;
            if (r > maxR) break;
            
            this.ctx.beginPath();
            this.ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
            this.ctx.strokeStyle = n % 2 === 1 ? 'rgba(0, 212, 255, 0.6)' : 'rgba(124, 58, 237, 0.6)';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }

        const rayCount = 24;
        for (let i = 0; i < rayCount; i++) {
            const angle = (i / rayCount) * Math.PI * 2;
            const r = maxR * (0.3 + Math.random() * 0.5);
            const x1 = centerX + Math.cos(angle) * r;
            const y1 = centerY;
            const focusY = centerY - focalLength * 0.5;

            const gradient = this.ctx.createLinearGradient(x1, y1 - 100, centerX, focusY);
            gradient.addColorStop(0, 'rgba(0, 212, 255, 0.8)');
            gradient.addColorStop(1, 'rgba(245, 158, 11, 0.3)');

            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1 - 100);
            this.ctx.lineTo(x1, y1);
            this.ctx.lineTo(centerX, focusY);
            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 1.5;
            this.ctx.stroke();
        }

        const focusGradient = this.ctx.createRadialGradient(
            centerX, focusY, 0,
            centerX, focusY, 15
        );
        focusGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        focusGradient.addColorStop(0.4, 'rgba(0, 212, 255, 0.8)');
        focusGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        this.ctx.beginPath();
        this.ctx.arc(centerX, focusY, 15, 0, Math.PI * 2);
        this.ctx.fillStyle = focusGradient;
        this.ctx.fill();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '12px sans-serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('光路追踪', centerX, 30);
        this.ctx.fillText('波带片', centerX, centerY + 30);
        this.ctx.fillText('焦点', centerX, focusY - 25);
        this.ctx.fillText(`f = ${focalLength} mm`, centerX, focusY - 10);
    }

    renderColorBar() {
        const w = this.displayWidth;
        const h = this.displayHeight;
        const barW = 15;
        const barH = 120;
        const x = w - 35;
        const y = h / 2 - barH / 2;

        const gradient = this.ctx.createLinearGradient(x, y + barH, x, y);
        gradient.addColorStop(0, '#000000');
        gradient.addColorStop(0.5, '#0064ff');
        gradient.addColorStop(1, '#ffffff');

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(x, y, barW, barH);
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.strokeRect(x, y, barW, barH);

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '10px monospace';
        this.ctx.textAlign = 'right';
        this.ctx.fillText('1.0', x - 5, y + 10);
        this.ctx.fillText('0.5', x - 5, y + barH / 2 + 4);
        this.ctx.fillText('0.0', x - 5, y + barH);
    }

    renderParticles() {
        this.particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < -200 || p.x > 200) p.vx *= -1;
            if (p.y < -150 || p.y > 150) p.vy *= -1;

            const cx = this.displayWidth / 2 + this.pan.x;
            const cy = this.displayHeight / 2 + this.pan.y;

            this.ctx.beginPath();
            this.ctx.arc(cx + p.x * this.zoom, cy + p.y * this.zoom, p.size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(0, 212, 255, ${p.alpha})`;
            this.ctx.fill();
        });
    }

    zoomIn() {
        this.zoom = Math.min(10, this.zoom * 1.2);
    }

    zoomOut() {
        this.zoom = Math.max(0.1, this.zoom / 1.2);
    }

    resetView() {
        this.zoom = 1;
        this.pan = { x: 0, y: 0 };
    }

    setZoom(level) {
        this.zoom = Math.max(0.1, Math.min(10, level));
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
}

window.FresnelRenderer = FresnelRenderer;
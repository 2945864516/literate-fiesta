// app.js - Main Application Logic

class FresnelApp {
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
            samplePoints: 256,
            normalization: true
        };

        this.lockedParams = new Set();
        this.paramHistory = [];
        this.snapshots = [];
        this.comparisonConfig = { configA: null, configB: null };
        this.isScanning = false;
        this.scanResults = [];

        this.simulation = null;
        this.renderer = null;
        this.debounceTimer = null;

        this.init();
    }

    init() {
        this.simulation = new window.FresnelSimulation();
        this.renderer = new window.FresnelRenderer();
        this.renderer.setSimulation(this.simulation);

        this.bindEvents();
        this.loadTemplates();
        this.loadFromStorage();
        this.updateAll();
        this.showNotification('菲涅耳波带片仿真系统已就绪', 'success');
    }

    bindEvents() {
        this.bindParamSliders();
        this.bindStepButtons();
        this.bindLockButtons();
        this.bindRadioGroups();
        this.bindToggles();
        this.bindSelects();
        this.bindViewTabs();
        this.bindZoomControls();
        this.bindHistoryControls();
        this.bindTemplateControls();
        this.bindScanControls();
        this.bindComparisonControls();
        this.bindExportControls();
        this.bindPanelControls();
        this.bindCollapsibles();
    }

    bindParamSliders() {
        const sliders = ['rings', 'focalLength', 'wavelength', 'diffOrder', 
                         'temperature', 'pressure', 'refractiveIndex',
                         'defectDensity', 'turbulenceStrength', 'windSpeed',
                         'polarizationAngle'];

        sliders.forEach(param => {
            const slider = document.getElementById(param);
            const numInput = document.getElementById(param + 'Num');
            
            if (slider) {
                slider.addEventListener('input', (e) => {
                    const value = parseFloat(e.target.value);
                    this.updateParam(param, value);
                    if (numInput) numInput.value = value;
                    this.updateValueDisplay(param, value);
                });
            }

            if (numInput) {
                numInput.addEventListener('change', (e) => {
                    const value = parseFloat(e.target.value);
                    const min = parseFloat(numInput.min);
                    const max = parseFloat(numInput.max);
                    const clampedValue = Math.max(min, Math.min(max, value));
                    this.updateParam(param, clampedValue);
                    if (slider) slider.value = clampedValue;
                    this.updateValueDisplay(param, clampedValue);
                });
            }
        });
    }

    bindStepButtons() {
        document.querySelectorAll('.step-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const param = btn.dataset.param;
                const action = btn.dataset.action;
                const step = this.getStepSize(param);
                const current = this.params[param];
                const newValue = action === 'increase' ? current + step : current - step;
                this.updateParam(param, newValue);
            });
        });
    }

    getStepSize(param) {
        const steps = {
            rings: 1,
            focalLength: 10,
            wavelength: 5,
            diffOrder: 1,
            temperature: 1,
            pressure: 0.01,
            refractiveIndex: 0.0001
        };
        return steps[param] || 0.1;
    }

    bindLockButtons() {
        document.querySelectorAll('.lock-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const param = btn.dataset.param;
                if (this.lockedParams.has(param)) {
                    this.lockedParams.delete(param);
                    btn.textContent = '🔓';
                    btn.classList.remove('locked');
                } else {
                    this.lockedParams.add(param);
                    btn.textContent = '🔒';
                    btn.classList.add('locked');
                }
                this.saveToStorage();
            });
        });
    }

    bindRadioGroups() {
        document.querySelectorAll('input[type="radio"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                const name = e.target.name;
                const value = e.target.value;
                this.updateParam(name, value);

                if (name === 'polarization') {
                    const angleGroup = document.getElementById('polarizationAngleGroup');
                    angleGroup.style.display = value === 'linear' ? 'flex' : 'none';
                }
            });
        });
    }

    bindToggles() {
        const toggles = [
            { id: 'enableDefects', param: 'enableDefects', target: 'defectControls' },
            { id: 'enableTurbulence', param: 'enableTurbulence', target: 'turbulenceControls' },
            { id: 'normalization', param: 'normalization' }
        ];

        toggles.forEach(({ id, param, target }) => {
            const checkbox = document.getElementById(id);
            if (checkbox) {
                checkbox.addEventListener('change', (e) => {
                    this.updateParam(param, e.target.checked);
                    if (target) {
                        const controls = document.getElementById(target);
                        controls.style.display = e.target.checked ? 'block' : 'none';
                    }
                });
            }
        });
    }

    bindSelects() {
        const selects = ['defectType', 'samplePoints'];
        selects.forEach(id => {
            const select = document.getElementById(id);
            if (select) {
                select.addEventListener('change', (e) => {
                    const param = id === 'samplePoints' ? 'samplePoints' : id;
                    const value = id === 'samplePoints' ? parseInt(e.target.value) : e.target.value;
                    this.updateParam(param, value);
                });
            }
        });
    }

    bindViewTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const view = btn.dataset.view;
                this.renderer.setView(view);
                this.render();
            });
        });
    }

    bindZoomControls() {
        document.getElementById('zoomIn')?.addEventListener('click', () => {
            this.renderer.zoomIn();
        });

        document.getElementById('zoomOut')?.addEventListener('click', () => {
            this.renderer.zoomOut();
        });

        document.getElementById('resetView')?.addEventListener('click', () => {
            this.renderer.resetView();
        });
    }

    bindHistoryControls() {
        document.getElementById('saveSnapshot')?.addEventListener('click', () => {
            this.saveSnapshot();
        });

        document.getElementById('clearHistory')?.addEventListener('click', () => {
            this.paramHistory = [];
            this.snapshots = [];
            this.updateHistoryDisplay();
            this.showNotification('历史记录已清空', 'info');
        });

        document.getElementById('paramHistory')?.addEventListener('click', (e) => {
            const item = e.target.closest('.history-item');
            if (item && item.dataset.index) {
                const index = parseInt(item.dataset.index);
                this.loadSnapshot(index);
            }
        });
    }

    bindTemplateControls() {
        document.querySelectorAll('.template-card').forEach(card => {
            card.addEventListener('click', () => {
                const template = card.dataset.template;
                this.loadTemplate(template);
            });
        });
    }

    bindScanControls() {
        document.getElementById('startScan')?.addEventListener('click', () => {
            this.startParameterScan();
        });
    }

    bindComparisonControls() {
        document.getElementById('splitViewBtn')?.addEventListener('click', () => {
            this.openComparison();
        });

        document.getElementById('closeComparison')?.addEventListener('click', () => {
            this.closeComparison();
        });

        document.getElementById('closeScanModal')?.addEventListener('click', () => {
            document.getElementById('scanModal').style.display = 'none';
        });
    }

    bindExportControls() {
        document.getElementById('exportReport')?.addEventListener('click', () => {
            this.exportPDFReport();
        });
    }

    bindPanelControls() {
        document.getElementById('collapseParams')?.addEventListener('click', () => {
            const sidebar = document.getElementById('paramSidebar');
            sidebar.classList.toggle('collapsed');
            const btn = document.getElementById('collapseParams');
            btn.textContent = sidebar.classList.contains('collapsed') ? '▶' : '◀';
        });
    }

    bindCollapsibles() {
        document.querySelectorAll('.collapsible-header').forEach(header => {
            header.addEventListener('click', () => {
                header.closest('.collapsible').classList.toggle('collapsed');
            });
        });
    }

    updateParam(param, value) {
        if (this.lockedParams.has(param)) {
            this.showNotification(`${param} 已锁定，请先解锁`, 'warning');
            return;
        }

        this.params[param] = value;

        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.updateAll();
        }, 50);
    }

    updateValueDisplay(param, value) {
        const displayMap = {
            temperature: (v) => `${v} K`,
            pressure: (v) => `${v.toFixed(2)} atm`,
            refractiveIndex: (v) => v.toFixed(4),
            defectDensity: (v) => `${v}%`,
            turbulenceStrength: (v) => `${v.toExponential(1)}`,
            windSpeed: (v) => `${v.toFixed(1)} m/s`,
            polarizationAngle: (v) => `${v}°`
        };

        const display = displayMap[param];
        const valueEl = document.getElementById(param + 'Value');
        if (valueEl && display) {
            valueEl.textContent = display(value);
        }
    }

    updateAll() {
        this.render();
        this.calculateAndDisplayData();
        this.addToHistory();
        this.saveToStorage();
    }

    render() {
        this.renderer.render(this.params);
    }

    calculateAndDisplayData() {
        const results = this.simulation.calculateAll(this.params);
        this.displayOpticalParams(results);
        this.displayEfficiency(results);
        this.displayAberration(results);
    }

    displayOpticalParams(results) {
        const container = document.getElementById('dataContent');
        if (!container) return;

        const html = `
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">最外环半径</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.outerRadius.toFixed(4)} mm</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">数值孔径</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.NA.toFixed(4)}</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">分辨率</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.resolution.toFixed(2)} μm</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">焦深</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.depthOfFocus.toFixed(2)} μm</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">通光孔径</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.aperture.toFixed(2)} mm</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">波带总面积</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.totalArea.toFixed(2)} mm²</span>
                </div>
            </div>
        `;
        
        if (document.querySelector('.data-tab.active')?.dataset.data === 'optical') {
            container.innerHTML = html;
        }
    }

    displayEfficiency(results) {
        const container = document.getElementById('dataContent');
        if (!container) return;

        const efficiencyHtml = `
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">一级衍射效率</span>
                    <span style="float: right; color: #10b981; font-family: monospace;">${(results.firstOrderEfficiency * 100).toFixed(2)}%</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">零级透过率</span>
                    <span style="float: right; color: #f59e0b; font-family: monospace;">${(results.zeroOrderTransmittance * 100).toFixed(2)}%</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">理论极限</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${(results.theoreticalMax * 100).toFixed(2)}%</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">聚焦效率</span>
                    <span style="float: right; color: #7c3aed; font-family: monospace;">${(results.focusingEfficiency * 100).toFixed(2)}%</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">散射损失</span>
                    <span style="float: right; color: #ef4444; font-family: monospace;">${(results.scatteringLoss * 100).toFixed(2)}%</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">吸收损失</span>
                    <span style="float: right; color: #ef4444; font-family: monospace;">${(results.absorptionLoss * 100).toFixed(2)}%</span>
                </div>
            </div>
        `;

        if (document.querySelector('.data-tab.active')?.dataset.data === 'efficiency') {
            container.innerHTML = efficiencyHtml;
        }
    }

    displayAberration(results) {
        const container = document.getElementById('dataContent');
        if (!container) return;

        const aberrationHtml = `
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">球差</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.sphericalAberration.toFixed(4)} λ</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">彗差</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.coma.toFixed(4)} λ</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">像散</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.astigmatism.toFixed(4)} λ</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">场曲</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.fieldCurvature.toFixed(4)} λ</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">畸变</span>
                    <span style="float: right; color: #00d4ff; font-family: monospace;">${results.distortion.toFixed(4)} %</span>
                </div>
                <div style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <span style="color: #a1a1aa; font-size: 12px;">RMS波前误差</span>
                    <span style="float: right; color: #f59e0b; font-family: monospace;">${results.wavefrontRMS.toFixed(4)} λ</span>
                </div>
            </div>
        `;

        if (document.querySelector('.data-tab.active')?.dataset.data === 'aberration') {
            container.innerHTML = aberrationHtml;
        }
    }

    saveSnapshot() {
        const snapshot = {
            params: { ...this.params },
            timestamp: new Date().toLocaleTimeString()
        };
        this.snapshots.push(snapshot);
        this.addToHistory();
        this.showNotification('快照已保存', 'success');
    }

    loadSnapshot(index) {
        if (this.snapshots[index]) {
            const snapshot = this.snapshots[index];
            Object.assign(this.params, snapshot.params);
            this.syncUIWithParams();
            this.updateAll();
            this.showNotification('配置已恢复', 'info');
        }
    }

    addToHistory() {
        if (this.paramHistory.length > 20) {
            this.paramHistory.shift();
        }
        this.paramHistory.push({
            params: { ...this.params },
            timestamp: new Date().toLocaleTimeString()
        });
        this.updateHistoryDisplay();
    }

    updateHistoryDisplay() {
        const list = document.getElementById('paramHistory');
        if (!list) return;

        list.innerHTML = this.paramHistory.slice(-5).reverse().map((item, idx) => `
            <div class="history-item" data-index="${this.paramHistory.length - 1 - idx}">
                <span class="history-label">配置 ${this.paramHistory.length - idx}</span>
                <span class="history-time">${item.timestamp}</span>
            </div>
        `).join('');
    }

    loadTemplates() {
        this.templates = {
            xray: {
                rings: 100,
                focalLength: 200,
                wavelength: 0.5,
                zoneType: 'blazed',
                samplePoints: 256
            },
            visible: {
                rings: 20,
                focalLength: 100,
                wavelength: 632.8,
                zoneType: 'binary',
                samplePoints: 256
            },
            uv: {
                rings: 50,
                focalLength: 50,
                wavelength: 248,
                zoneType: 'blazed',
                samplePoints: 256
            },
            custom: {
                rings: 10,
                focalLength: 100,
                wavelength: 632.8,
                zoneType: 'binary',
                samplePoints: 256
            }
        };
    }

    loadTemplate(name) {
        if (this.templates[name]) {
            Object.assign(this.params, this.templates[name]);
            this.syncUIWithParams();
            this.updateAll();
            this.showNotification(`模板 "${name}" 已加载`, 'success');
        }
    }

    syncUIWithParams() {
        Object.keys(this.params).forEach(param => {
            const slider = document.getElementById(param);
            const numInput = document.getElementById(param + 'Num');
            const value = this.params[param];

            if (slider && slider.type === 'range') {
                slider.value = value;
            }
            if (numInput) {
                numInput.value = value;
            }

            this.updateValueDisplay(param, value);
        });

        if (this.params.zoneType) {
            const radio = document.querySelector(`input[name="zoneType"][value="${this.params.zoneType}"]`);
            if (radio) radio.checked = true;
        }
        if (this.params.polarization) {
            const radio = document.querySelector(`input[name="polarization"][value="${this.params.polarization}"]`);
            if (radio) radio.checked = true;
        }

        ['enableDefects', 'enableTurbulence', 'normalization'].forEach(id => {
            const checkbox = document.getElementById(id);
            if (checkbox) checkbox.checked = this.params[id];
        });

        if (this.params.samplePoints) {
            const select = document.getElementById('samplePoints');
            if (select) select.value = this.params.samplePoints.toString();
        }
        if (this.params.defectType) {
            const select = document.getElementById('defectType');
            if (select) select.value = this.params.defectType;
        }
    }

    async startParameterScan() {
        if (this.isScanning) return;

        const param = document.getElementById('scanParam').value;
        const start = parseFloat(document.getElementById('scanStart').value);
        const end = parseFloat(document.getElementById('scanEnd').value);
        const step = parseFloat(document.getElementById('scanStep').value);

        this.isScanning = true;
        this.scanResults = [];
        const originalValue = this.params[param];

        this.showLoading(true);

        for (let value = start; value <= end; value += step) {
            this.params[param] = value;
            const results = this.simulation.calculateAll(this.params);
            this.scanResults.push({
                paramValue: value,
                efficiency: results.firstOrderEfficiency,
                focusSize: results.focusSpotSize
            });
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        this.params[param] = originalValue;
        this.isScanning = false;
        this.showLoading(false);

        this.displayScanResults();
    }

    displayScanResults() {
        const modal = document.getElementById('scanModal');
        modal.style.display = 'flex';

        const canvas = document.getElementById('scanChart');
        const ctx = canvas.getContext('2d');
        canvas.width = modal.clientWidth - 40;
        canvas.height = 300;

        const data = this.scanResults;
        const maxEff = Math.max(...data.map(d => d.efficiency));

        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();

        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 2;
        ctx.beginPath();

        data.forEach((point, idx) => {
            const x = (idx / (data.length - 1)) * canvas.width;
            const y = canvas.height - (point.efficiency / maxEff) * canvas.height;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        const summary = document.getElementById('scanSummary');
        const best = data.reduce((a, b) => a.efficiency > b.efficiency ? a : b);
        summary.innerHTML = `
            <p>最佳参数: ${best.paramValue}</p>
            <p>最高效率: ${(best.efficiency * 100).toFixed(2)}%</p>
        `;
    }

    openComparison() {
        const overlay = document.getElementById('comparisonOverlay');
        overlay.style.display = 'block';
        this.comparisonConfig.configA = { ...this.params };
    }

    closeComparison() {
        document.getElementById('comparisonOverlay').style.display = 'none';
    }

    async exportPDFReport() {
        this.showNotification('正在生成报告...', 'info');

        const reportData = {
            title: '菲涅耳波带片仿真报告',
            timestamp: new Date().toLocaleString(),
            params: this.params,
            results: this.simulation.calculateAll(this.params)
        };

        const html = this.generateReportHTML(reportData);
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `FZP_Report_${Date.now()}.html`;
        a.click();
        
        URL.revokeObjectURL(url);
        this.showNotification('报告已导出', 'success');
    }

    generateReportHTML(data) {
        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${data.title}</title>
    <style>
        body { font-family: sans-serif; background: #0a0a1a; color: #fff; padding: 40px; }
        h1 { color: #00ffff; text-align: center; }
        .section { margin: 20px 0; padding: 20px; background: rgba(0,255,255,0.1); border-radius: 10px; }
        .param-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .param-item { padding: 10px; background: rgba(255,255,255,0.05); border-radius: 5px; }
        .param-label { font-size: 12px; color: #888; }
        .param-value { font-size: 18px; font-weight: bold; color: #00ffff; }
    </style>
</head>
<body>
    <h1>${data.title}</h1>
    <p style="text-align:center;color:#888">生成时间: ${data.timestamp}</p>
    
    <div class="section">
        <h2>仿真参数</h2>
        <div class="param-grid">
            <div class="param-item">
                <div class="param-label">环数</div>
                <div class="param-value">${data.params.rings}</div>
            </div>
            <div class="param-item">
                <div class="param-label">焦距</div>
                <div class="param-value">${data.params.focalLength} mm</div>
            </div>
            <div class="param-item">
                <div class="param-label">波长</div>
                <div class="param-value">${data.params.wavelength} nm</div>
            </div>
            <div class="param-item">
                <div class="param-label">波带类型</div>
                <div class="param-value">${data.params.zoneType}</div>
            </div>
            <div class="param-item">
                <div class="param-label">衍射级次</div>
                <div class="param-value">${data.params.diffOrder}</div>
            </div>
            <div class="param-item">
                <div class="param-label">采样点</div>
                <div class="param-value">${data.params.samplePoints}</div>
            </div>
        </div>
    </div>
    
    <div class="section">
        <h2>计算结果</h2>
        <div class="param-grid">
            <div class="param-item">
                <div class="param-label">一级衍射效率</div>
                <div class="param-value">${(data.results.firstOrderEfficiency * 100).toFixed(2)}%</div>
            </div>
            <div class="param-item">
                <div class="param-label">最外环半径</div>
                <div class="param-value">${data.results.outerRadius.toFixed(4)} mm</div>
            </div>
            <div class="param-item">
                <div class="param-label">数值孔径</div>
                <div class="param-value">${data.results.NA.toFixed(4)}</div>
            </div>
            <div class="param-item">
                <div class="param-label">理论分辨率</div>
                <div class="param-value">${data.results.resolution.toFixed(2)} μm</div>
            </div>
            <div class="param-item">
                <div class="param-label">RMS波前误差</div>
                <div class="param-value">${data.results.wavefrontRMS.toFixed(4)} λ</div>
            </div>
            <div class="param-item">
                <div class="param-label">聚焦效率</div>
                <div class="param-value">${(data.results.focusingEfficiency * 100).toFixed(2)}%</div>
            </div>
        </div>
    </div>
</body>
</html>`;
    }

    saveToStorage() {
        try {
            localStorage.setItem('fresnelParams', JSON.stringify({
                params: this.params,
                lockedParams: Array.from(this.lockedParams)
            }));
        } catch (e) {
            console.warn('无法保存到本地存储');
        }
    }

    loadFromStorage() {
        try {
            const saved = localStorage.getItem('fresnelParams');
            if (saved) {
                const data = JSON.parse(saved);
                Object.assign(this.params, data.params);
                this.lockedParams = new Set(data.lockedParams || []);
                this.syncUIWithParams();
            }
        } catch (e) {
            console.warn('无法从本地存储加载');
        }
    }

    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = show ? 'flex' : 'none';
        }
    }

    showNotification(message, type = 'info') {
        const container = document.getElementById('notifications');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        container.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
}

document.querySelectorAll('.data-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.data-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        const dataType = tab.dataset.data;
        if (window.fresnelApp) {
            window.fresnelApp.calculateAndDisplayData();
        }
    });
});

document.addEventListener('DOMContentLoaded', () => {
    window.fresnelApp = new FresnelApp();
});

window.FresnelApp = FresnelApp;

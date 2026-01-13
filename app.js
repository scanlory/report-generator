/**
 * Report Generator - CSV to PDF Graph Reports
 * Main Application Logic
 */

// ========================================
// State Management
// ========================================
const state = {
    files: [],
    reports: [],
    charts: new Map()
};

// ========================================
// DOM Elements
// ========================================
const elements = {
    uploadZone: document.getElementById('uploadZone'),
    fileInput: document.getElementById('fileInput'),
    browseBtn: document.getElementById('browseBtn'),
    addMoreBtn: document.getElementById('addMoreBtn'),
    generateAllBtn: document.getElementById('generateAllBtn'),
    filesSection: document.getElementById('filesSection'),
    filesList: document.getElementById('filesList'),
    reportsSection: document.getElementById('reportsSection'),
    reportsContainer: document.getElementById('reportsContainer'),
    toastContainer: document.getElementById('toastContainer')
};

// ========================================
// Initialization
// ========================================
document.addEventListener('DOMContentLoaded', init);

function init() {
    setupEventListeners();
}

function setupEventListeners() {
    // File input
    elements.browseBtn.addEventListener('click', () => elements.fileInput.click());
    elements.addMoreBtn.addEventListener('click', () => elements.fileInput.click());
    elements.fileInput.addEventListener('change', handleFileSelect);

    // Drag and drop
    elements.uploadZone.addEventListener('dragover', handleDragOver);
    elements.uploadZone.addEventListener('dragleave', handleDragLeave);
    elements.uploadZone.addEventListener('drop', handleDrop);
    elements.uploadZone.addEventListener('click', (e) => {
        if (e.target === elements.uploadZone || e.target.closest('.upload-zone')) {
            elements.fileInput.click();
        }
    });

    // Generate all
    elements.generateAllBtn.addEventListener('click', generateAllReports);
}

// ========================================
// File Handling
// ========================================
function handleDragOver(e) {
    e.preventDefault();
    elements.uploadZone.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    elements.uploadZone.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    elements.uploadZone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.name.endsWith('.csv'));
    if (files.length > 0) {
        processFiles(files);
    } else {
        showToast('Please upload CSV files only', 'error');
    }
}

function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        processFiles(files);
    }
    e.target.value = ''; // Reset input
}

function processFiles(files) {
    files.forEach(file => {
        const id = generateId();
        const fileData = {
            id,
            file,
            name: file.name,
            size: formatFileSize(file.size),
            status: 'pending'
        };
        state.files.push(fileData);
    });
    updateFilesUI();
    showToast(`${files.length} file(s) added`, 'success');
}

function removeFile(id) {
    state.files = state.files.filter(f => f.id !== id);
    updateFilesUI();
}

function updateFilesUI() {
    if (state.files.length === 0) {
        elements.filesSection.style.display = 'none';
        return;
    }

    elements.filesSection.style.display = 'block';
    elements.filesList.innerHTML = state.files.map(f => `
        <div class="file-item" data-id="${f.id}">
            <div class="file-icon">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <polyline points="14,2 14,8 20,8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
            <div class="file-info">
                <div class="file-name">${escapeHtml(f.name)}</div>
                <div class="file-meta">
                    <span class="file-meta-item">${f.size}</span>
                    <span class="file-meta-item">${f.status === 'pending' ? 'Ready to process' : 'Processed'}</span>
                </div>
            </div>
            <div class="file-actions">
                <button class="btn btn-danger" onclick="removeFile('${f.id}')" title="Remove file">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <polyline points="3,6 5,6 21,6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
            </div>
        </div>
    `).join('');
}

// ========================================
// CSV Parsing
// ========================================
function parseCSV(content) {
    const lines = content.split(/\r?\n/).filter(line => line.trim());
    const metadata = {};
    const data = [];
    let dataStartIndex = -1;

    // Find the data header row
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('Voltage(kV)')) {
            dataStartIndex = i;
            break;
        }
        // Parse metadata
        const parts = line.split(',');
        if (parts[0] && parts[1]) {
            const key = parts[0].trim();
            const value = parts[1].trim();
            if (key && value) {
                metadata[key] = value;
            }
        }
    }

    // Parse data rows
    if (dataStartIndex >= 0) {
        for (let i = dataStartIndex + 1; i < lines.length; i++) {
            const parts = lines[i].split(',');
            if (parts.length >= 4 && !isNaN(parseFloat(parts[0]))) {
                data.push({
                    voltage: parseFloat(parts[0]),
                    current: parseFloat(parts[1]),
                    time: parseFloat(parts[2]),
                    resistance: parseFloat(parts[4]) || 0
                });
            }
        }
    }

    // Parse OverCurrent value
    let overCurrent = null;
    if (metadata['OverCurrent']) {
        const match = metadata['OverCurrent'].match(/([\d.]+)/);
        if (match) {
            overCurrent = parseFloat(match[1]);
        }
    }

    return { metadata, data, overCurrent };
}

// ========================================
// Report Generation
// ========================================
async function generateAllReports() {
    if (state.files.length === 0) {
        showToast('No files to process', 'error');
        return;
    }

    elements.generateAllBtn.disabled = true;
    elements.generateAllBtn.innerHTML = '<span class="spinner"></span> Generating...';

    state.reports = [];
    elements.reportsContainer.innerHTML = '';

    for (const fileData of state.files) {
        try {
            const content = await readFileContent(fileData.file);
            const parsed = parseCSV(content);

            const report = {
                id: fileData.id,
                fileName: fileData.name,
                metadata: parsed.metadata,
                data: parsed.data,
                overCurrent: parsed.overCurrent
            };

            state.reports.push(report);
            renderReport(report);
            fileData.status = 'processed';
        } catch (error) {
            console.error('Error processing file:', fileData.name, error);
            showToast(`Error processing ${fileData.name}`, 'error');
        }
    }

    updateFilesUI();
    elements.reportsSection.style.display = 'block';
    elements.generateAllBtn.disabled = false;
    elements.generateAllBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12 18V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M9 15L12 12L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Generate All PDFs
    `;

    showToast(`${state.reports.length} report(s) generated`, 'success');
}

function readFileContent(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

function renderReport(report) {
    const reportEl = document.createElement('div');
    reportEl.className = 'report-card';
    reportEl.id = `report-${report.id}`;

    const testName = report.metadata['Test Name'] || report.fileName.replace('.csv', '');
    const dateTime = report.metadata['DateTime'] || 'N/A';
    const doneBy = report.metadata['Done By'] || 'N/A';
    const device = report.metadata['Device'] || 'N/A';
    const serialNumber = report.metadata['Device Serial Number'] || 'N/A';
    const modelNumber = report.metadata['Device Model Number'] || 'N/A';
    const testResult = report.metadata['Test Result'] || 'N/A';
    const maxVoltage = report.metadata['Max Voltage'] || 'N/A';
    const maxCurrent = report.metadata['Max Current'] || 'N/A';

    reportEl.innerHTML = `
        <div class="report-header">
            <div class="report-title">
                <h3>${escapeHtml(testName)}</h3>
                <span class="report-badge">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <polyline points="20,6 9,17 4,12" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    ${escapeHtml(testResult)}
                </span>
            </div>
        </div>
        <div class="report-metadata">
            <div class="metadata-item">
                <span class="metadata-label">Date/Time</span>
                <span class="metadata-value">${escapeHtml(dateTime)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Operator</span>
                <span class="metadata-value">${escapeHtml(doneBy)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Device</span>
                <span class="metadata-value">${escapeHtml(device)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Serial Number</span>
                <span class="metadata-value">${escapeHtml(serialNumber)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Model Number</span>
                <span class="metadata-value">${escapeHtml(modelNumber)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Max Voltage</span>
                <span class="metadata-value">${escapeHtml(maxVoltage)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Max Current</span>
                <span class="metadata-value">${escapeHtml(maxCurrent)}</span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">OverCurrent Limit</span>
                <span class="metadata-value">${report.overCurrent ? report.overCurrent + ' µA' : 'N/A'}</span>
            </div>
        </div>
        <div class="report-chart">
            <div class="chart-container">
                <canvas id="chart-${report.id}"></canvas>
            </div>
            <div class="chart-legend">
                <div class="legend-item">
                    <span class="legend-color voltage"></span>
                    <span>Voltage (kV)</span>
                </div>
                <div class="legend-item">
                    <span class="legend-color current"></span>
                    <span>Current (µA)</span>
                </div>
                ${report.overCurrent ? `
                <div class="legend-item">
                    <span class="legend-color overcurrent"></span>
                    <span>OverCurrent Limit</span>
                </div>
                ` : ''}
            </div>
        </div>
        <div class="report-footer">
            <button class="btn btn-success" onclick="downloadPDF('${report.id}')">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <polyline points="7,10 12,15 17,10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                Download PDF
            </button>
        </div>
    `;

    elements.reportsContainer.appendChild(reportEl);

    // Create chart after DOM is updated
    setTimeout(() => createChart(report), 100);
}

// ========================================
// Chart Creation
// ========================================
function createChart(report) {
    const ctx = document.getElementById(`chart-${report.id}`);
    if (!ctx) return;

    // Destroy existing chart if any
    if (state.charts.has(report.id)) {
        state.charts.get(report.id).destroy();
    }

    const times = report.data.map(d => d.time);
    const voltages = report.data.map(d => d.voltage);
    const currents = report.data.map(d => d.current);

    const datasets = [
        {
            label: 'Voltage (kV)',
            data: voltages,
            borderColor: '#6366f1',
            backgroundColor: 'rgba(99, 102, 241, 0.1)',
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            yAxisID: 'y',
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: '#6366f1'
        },
        {
            label: 'Current (µA)',
            data: currents,
            borderColor: '#22d3ee',
            backgroundColor: 'rgba(34, 211, 238, 0.1)',
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            yAxisID: 'y1',
            pointRadius: 3,
            pointHoverRadius: 5,
            pointBackgroundColor: '#22d3ee'
        }
    ];

    // Add OverCurrent line if available
    if (report.overCurrent) {
        datasets.push({
            label: 'OverCurrent Limit',
            data: Array(times.length).fill(report.overCurrent),
            borderColor: '#ef4444',
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            yAxisID: 'y1',
            pointRadius: 0,
            pointHoverRadius: 0
        });
    }

    const chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: times,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(26, 26, 36, 0.95)',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    callbacks: {
                        title: (items) => `Time: ${items[0].label}s`
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Time (s)',
                        color: '#94a3b8',
                        font: { size: 12, weight: 500 }
                    },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                },
                y: {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Voltage (kV)',
                        color: '#6366f1',
                        font: { size: 12, weight: 500 }
                    },
                    ticks: { color: '#6366f1' },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Current (µA)',
                        color: '#22d3ee',
                        font: { size: 12, weight: 500 }
                    },
                    ticks: { color: '#22d3ee' },
                    grid: { drawOnChartArea: false }
                }
            }
        }
    });

    state.charts.set(report.id, chart);
}

// ========================================
// PDF Export
// ========================================

/**
 * Generate PDF content for a single report with vector graphics
 * @param {jsPDF} pdf - The jsPDF instance
 * @param {Object} report - The report data
 * @param {Chart} chart - The Chart.js instance (used for data, not rendering)
 * @param {boolean} addPage - Whether to add a new page before rendering
 */
function renderReportToPDF(pdf, report, chart, addPage = false) {
    if (addPage) {
        pdf.addPage();
    }

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);

    // ===== TITLE =====
    const testName = report.metadata['Test Name'] || report.fileName.replace('.csv', '');
    pdf.setFontSize(18);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(99, 102, 241);
    pdf.text(testName, margin, margin + 8);

    // ===== METADATA SECTION (Grid Layout) =====
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');

    const metadataItems = [
        { label: 'Date:', value: report.metadata['DateTime'] || 'N/A' },
        { label: 'Operator:', value: report.metadata['Done By'] || 'N/A' },
        { label: 'Device:', value: report.metadata['Device'] || 'N/A' },
        { label: 'Serial:', value: report.metadata['Device Serial Number'] || 'N/A' },
        { label: 'Model:', value: report.metadata['Device Model Number'] || 'N/A' },
        { label: 'Result:', value: report.metadata['Test Result'] || 'N/A' }
    ];

    const colWidth = contentWidth / 3;
    let yPos = margin + 16;

    metadataItems.forEach((item, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        const xPos = margin + (col * colWidth);
        const itemY = yPos + (row * 6);

        // Label (gray)
        pdf.setTextColor(120, 120, 120);
        pdf.setFont('helvetica', 'normal');
        pdf.text(item.label, xPos, itemY);

        // Value (dark)
        pdf.setTextColor(60, 60, 60);
        pdf.setFont('helvetica', 'bold');
        const labelWidth = pdf.getTextWidth(item.label) + 2;
        pdf.text(item.value, xPos + labelWidth, itemY);
    });

    // ===== CHART AREA (Vector Graphics) =====
    const chartTop = yPos + 20;
    const chartLeft = margin + 25; // Space for Y-axis labels
    const chartRight = pageWidth - margin - 25; // Space for Y2-axis labels
    const chartBottom = pageHeight - margin - 25; // Space for X-axis labels and legend
    const chartWidth = chartRight - chartLeft;
    const chartHeight = chartBottom - chartTop;

    // Get data from report
    const data = report.data;
    if (!data || data.length === 0) return;

    const times = data.map(d => d.time);
    const voltages = data.map(d => d.voltage);
    const currents = data.map(d => d.current);

    // Calculate scales
    const timeMin = Math.min(...times);
    const timeMax = Math.max(...times);
    const voltageMin = 0;
    const voltageMax = Math.ceil(Math.max(...voltages) * 1.1);
    const currentMin = 0;
    const currentMax = report.overCurrent ? Math.max(report.overCurrent * 1.1, Math.max(...currents) * 1.1) : Math.max(...currents) * 1.1;

    // Helper functions to convert data to chart coordinates
    const timeToX = (t) => chartLeft + ((t - timeMin) / (timeMax - timeMin)) * chartWidth;
    const voltageToY = (v) => chartBottom - ((v - voltageMin) / (voltageMax - voltageMin)) * chartHeight;
    const currentToY = (c) => chartBottom - ((c - currentMin) / (currentMax - currentMin)) * chartHeight;

    // Draw chart background
    pdf.setFillColor(250, 250, 252);
    pdf.rect(chartLeft, chartTop, chartWidth, chartHeight, 'F');

    // Draw grid lines
    pdf.setDrawColor(230, 230, 235);
    pdf.setLineWidth(0.2);

    // Horizontal grid lines (5 lines)
    for (let i = 0; i <= 5; i++) {
        const y = chartTop + (i / 5) * chartHeight;
        pdf.line(chartLeft, y, chartRight, y);
    }

    // Vertical grid lines
    const timeRange = timeMax - timeMin;
    const timeStep = Math.ceil(timeRange / 10);
    for (let t = Math.ceil(timeMin); t <= timeMax; t += timeStep) {
        const x = timeToX(t);
        pdf.line(x, chartTop, x, chartBottom);
    }

    // ===== Draw OverCurrent line (dashed red) =====
    if (report.overCurrent) {
        const ocY = currentToY(report.overCurrent);
        pdf.setDrawColor(239, 68, 68);
        pdf.setLineWidth(0.5);
        pdf.setLineDashPattern([2, 2], 0);
        pdf.line(chartLeft, ocY, chartRight, ocY);
        pdf.setLineDashPattern([], 0);
    }

    // ===== Draw Current line (cyan) =====
    pdf.setDrawColor(34, 211, 238);
    pdf.setLineWidth(0.8);

    // Draw filled area under current
    pdf.setFillColor(34, 211, 238, 0.15);
    let currentPath = `${chartLeft} ${chartBottom} `;
    for (let i = 0; i < data.length; i++) {
        const x = timeToX(times[i]);
        const y = currentToY(currents[i]);
        currentPath += `${x} ${y} `;
    }
    currentPath += `${timeToX(times[times.length - 1])} ${chartBottom}`;

    // Draw current line
    for (let i = 0; i < data.length - 1; i++) {
        const x1 = timeToX(times[i]);
        const y1 = currentToY(currents[i]);
        const x2 = timeToX(times[i + 1]);
        const y2 = currentToY(currents[i + 1]);
        pdf.line(x1, y1, x2, y2);
    }

    // Draw current data points
    pdf.setFillColor(34, 211, 238);
    for (let i = 0; i < data.length; i++) {
        const x = timeToX(times[i]);
        const y = currentToY(currents[i]);
        pdf.circle(x, y, 0.8, 'F');
    }

    // ===== Draw Voltage line (purple) =====
    pdf.setDrawColor(99, 102, 241);
    pdf.setLineWidth(0.8);

    // Draw voltage line
    for (let i = 0; i < data.length - 1; i++) {
        const x1 = timeToX(times[i]);
        const y1 = voltageToY(voltages[i]);
        const x2 = timeToX(times[i + 1]);
        const y2 = voltageToY(voltages[i + 1]);
        pdf.line(x1, y1, x2, y2);
    }

    // Draw voltage data points
    pdf.setFillColor(99, 102, 241);
    for (let i = 0; i < data.length; i++) {
        const x = timeToX(times[i]);
        const y = voltageToY(voltages[i]);
        pdf.circle(x, y, 0.8, 'F');
    }

    // ===== Draw Axes =====
    pdf.setDrawColor(100, 100, 100);
    pdf.setLineWidth(0.3);

    // X-axis
    pdf.line(chartLeft, chartBottom, chartRight, chartBottom);
    // Left Y-axis
    pdf.line(chartLeft, chartTop, chartLeft, chartBottom);
    // Right Y-axis
    pdf.line(chartRight, chartTop, chartRight, chartBottom);

    // ===== Axis Labels =====
    pdf.setFontSize(8);
    pdf.setFont('helvetica', 'normal');

    // X-axis labels (Time)
    pdf.setTextColor(80, 80, 80);
    for (let t = Math.ceil(timeMin); t <= timeMax; t += timeStep) {
        const x = timeToX(t);
        pdf.text(t.toString(), x, chartBottom + 4, { align: 'center' });
    }

    // X-axis title
    pdf.setFontSize(9);
    pdf.setTextColor(80, 80, 80);
    pdf.text('Time (s)', chartLeft + chartWidth / 2, chartBottom + 10, { align: 'center' });

    // Left Y-axis labels (Voltage) - purple
    pdf.setFontSize(8);
    pdf.setTextColor(99, 102, 241);
    for (let i = 0; i <= 5; i++) {
        const v = voltageMin + (i / 5) * (voltageMax - voltageMin);
        const y = voltageToY(v);
        pdf.text(v.toFixed(1), chartLeft - 3, y + 1, { align: 'right' });
    }

    // Left Y-axis title
    pdf.setFontSize(9);
    pdf.text('Voltage (kV)', margin + 3, chartTop + chartHeight / 2, { angle: 90 });

    // Right Y-axis labels (Current) - cyan
    pdf.setFontSize(8);
    pdf.setTextColor(34, 211, 238);
    for (let i = 0; i <= 5; i++) {
        const c = currentMin + (i / 5) * (currentMax - currentMin);
        const y = currentToY(c);
        pdf.text(c.toFixed(0), chartRight + 3, y + 1, { align: 'left' });
    }

    // Right Y-axis title
    pdf.setFontSize(9);
    pdf.text('Current (µA)', pageWidth - margin - 3, chartTop + chartHeight / 2, { angle: -90 });

    // ===== LEGEND =====
    const legendY = pageHeight - margin - 8;
    const legendStartX = chartLeft;
    pdf.setFontSize(8);

    // Voltage legend
    pdf.setFillColor(99, 102, 241);
    pdf.rect(legendStartX, legendY - 2, 8, 3, 'F');
    pdf.setTextColor(80, 80, 80);
    pdf.text('Voltage (kV)', legendStartX + 10, legendY);

    // Current legend
    pdf.setFillColor(34, 211, 238);
    pdf.rect(legendStartX + 55, legendY - 2, 8, 3, 'F');
    pdf.text('Current (µA)', legendStartX + 65, legendY);

    // OverCurrent legend
    if (report.overCurrent) {
        pdf.setDrawColor(239, 68, 68);
        pdf.setLineWidth(0.5);
        pdf.setLineDashPattern([1.5, 1.5], 0);
        pdf.line(legendStartX + 120, legendY - 0.5, legendStartX + 128, legendY - 0.5);
        pdf.setLineDashPattern([], 0);
        pdf.text(`OverCurrent Limit (${report.overCurrent} µA)`, legendStartX + 130, legendY);
    }

    // ===== FOOTER =====
    pdf.setFontSize(7);
    pdf.setTextColor(150, 150, 150);
    pdf.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin, pageHeight - 5, { align: 'right' });
}

/**
 * Save PDF using File System Access API (with fallback)
 * @param {jsPDF} pdf - The jsPDF instance
 * @param {string} suggestedName - Suggested file name
 */
async function savePDFWithDialog(pdf, suggestedName) {
    const pdfBlob = pdf.output('blob');

    // Try to use File System Access API for "Save As" dialog
    if ('showSaveFilePicker' in window) {
        try {
            const fileHandle = await window.showSaveFilePicker({
                suggestedName: suggestedName,
                types: [{
                    description: 'PDF Document',
                    accept: { 'application/pdf': ['.pdf'] }
                }]
            });

            const writable = await fileHandle.createWritable();
            await writable.write(pdfBlob);
            await writable.close();

            showToast(`PDF saved: ${fileHandle.name}`, 'success');
            return true;
        } catch (err) {
            // User cancelled the dialog
            if (err.name === 'AbortError') {
                showToast('Save cancelled', 'info');
                return false;
            }
            // Fall through to fallback method
            console.warn('File System Access API failed, using fallback:', err);
        }
    }

    // Fallback: Use traditional download
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(`PDF saved: ${suggestedName}`, 'success');
    return true;
}

/**
 * Download a single report as PDF with Save As dialog
 */
async function downloadPDF(reportId) {
    const report = state.reports.find(r => r.id === reportId);
    if (!report) return;

    const chart = state.charts.get(reportId);
    if (!chart) return;

    showToast('Generating PDF...', 'info');

    try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });

        renderReportToPDF(pdf, report, chart, false);

        const testName = report.metadata['Test Name'] || report.fileName.replace('.csv', '');
        const fileName = `${testName.replace(/[^a-z0-9]/gi, '_')}_Report.pdf`;

        await savePDFWithDialog(pdf, fileName);
    } catch (error) {
        console.error('PDF generation error:', error);
        showToast('Error generating PDF', 'error');
    }
}

/**
 * Download all reports as a consolidated PDF with Save As dialog
 */
async function downloadAllPDFs() {
    if (state.reports.length === 0) {
        showToast('No reports to download', 'error');
        return;
    }

    showToast(`Generating consolidated PDF with ${state.reports.length} report(s)...`, 'info');

    try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });

        // Render each report on its own page
        for (let i = 0; i < state.reports.length; i++) {
            const report = state.reports[i];
            const chart = state.charts.get(report.id);

            if (chart) {
                renderReportToPDF(pdf, report, chart, i > 0);
            }
        }

        // Generate filename with date
        const dateStr = new Date().toISOString().split('T')[0];
        const fileName = `Test_Reports_${dateStr}.pdf`;

        await savePDFWithDialog(pdf, fileName);
    } catch (error) {
        console.error('PDF generation error:', error);
        showToast('Error generating consolidated PDF', 'error');
    }
}

// ========================================
// Utility Functions
// ========================================
function generateId() {
    return 'id_' + Math.random().toString(36).substr(2, 9);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const iconPaths = {
        success: '<polyline points="20,6 9,17 4,12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
        error: '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/><line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
        info: '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/><line x1="12" y1="16" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="8" x2="12.01" y2="8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    };

    toast.innerHTML = `
        <svg class="toast-icon ${type}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            ${iconPaths[type]}
        </svg>
        <span class="toast-message">${escapeHtml(message)}</span>
    `;

    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Make functions globally available
window.removeFile = removeFile;
window.downloadPDF = downloadPDF;
window.downloadAllPDFs = downloadAllPDFs;


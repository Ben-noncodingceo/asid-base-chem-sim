/**
 * 滴定曲线图表渲染器
 * 使用Canvas API绘制高质量的滴定曲线
 */

class ChartRenderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.padding = { top: 40, right: 60, bottom: 60, left: 70 };
        this.data = [];
        this.equivalencePoints = [];

        // 设置高DPI显示
        this.setupHighDPI();

        // 绑定窗口大小变化事件
        window.addEventListener('resize', () => this.setupHighDPI());
    }

    /**
     * 设置高DPI显示
     */
    setupHighDPI() {
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;

        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;

        this.ctx.scale(dpr, dpr);

        this.width = rect.width;
        this.height = rect.height;

        // 如果有数据，重新绘制
        if (this.data.length > 0) {
            this.draw();
        }
    }

    /**
     * 设置数据
     */
    setData(data, equivalencePoints = []) {
        this.data = data;
        this.equivalencePoints = equivalencePoints;
    }

    /**
     * 绘制图表
     */
    draw() {
        // 清空画布
        this.ctx.clearRect(0, 0, this.width, this.height);

        if (this.data.length === 0) {
            this.drawEmptyState();
            return;
        }

        // 计算绘图区域
        const chartWidth = this.width - this.padding.left - this.padding.right;
        const chartHeight = this.height - this.padding.top - this.padding.bottom;

        // 绘制背景网格
        this.drawGrid(chartWidth, chartHeight);

        // 绘制坐标轴
        this.drawAxes(chartWidth, chartHeight);

        // 绘制曲线
        this.drawCurve(chartWidth, chartHeight);

        // 绘制等当点标记
        this.drawEquivalencePoints(chartWidth, chartHeight);

        // 绘制图例
        this.drawLegend();
    }

    /**
     * 绘制空状态
     */
    drawEmptyState() {
        this.ctx.save();
        this.ctx.font = '20px Arial';
        this.ctx.fillStyle = '#999';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('点击"生成滴定曲线"按钮开始模拟', this.width / 2, this.height / 2);
        this.ctx.restore();
    }

    /**
     * 绘制网格
     */
    drawGrid(chartWidth, chartHeight) {
        this.ctx.save();
        this.ctx.strokeStyle = '#e9ecef';
        this.ctx.lineWidth = 1;

        // 水平网格线
        for (let i = 0; i <= 14; i++) {
            const y = this.padding.top + chartHeight * (1 - i / 14);
            this.ctx.beginPath();
            this.ctx.moveTo(this.padding.left, y);
            this.ctx.lineTo(this.padding.left + chartWidth, y);
            this.ctx.stroke();
        }

        // 垂直网格线
        const maxVolume = Math.max(...this.data.map(d => d.volume));
        const volumeStep = this.calculateNiceStep(maxVolume);
        const numLines = Math.ceil(maxVolume / volumeStep);

        for (let i = 0; i <= numLines; i++) {
            const x = this.padding.left + chartWidth * (i * volumeStep / maxVolume);
            if (x <= this.padding.left + chartWidth) {
                this.ctx.beginPath();
                this.ctx.moveTo(x, this.padding.top);
                this.ctx.lineTo(x, this.padding.top + chartHeight);
                this.ctx.stroke();
            }
        }

        this.ctx.restore();
    }

    /**
     * 绘制坐标轴
     */
    drawAxes(chartWidth, chartHeight) {
        this.ctx.save();
        this.ctx.strokeStyle = '#495057';
        this.ctx.lineWidth = 2;

        // 绘制X轴
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding.left, this.padding.top + chartHeight);
        this.ctx.lineTo(this.padding.left + chartWidth, this.padding.top + chartHeight);
        this.ctx.stroke();

        // 绘制Y轴
        this.ctx.beginPath();
        this.ctx.moveTo(this.padding.left, this.padding.top);
        this.ctx.lineTo(this.padding.left, this.padding.top + chartHeight);
        this.ctx.stroke();

        // 绘制X轴标签
        this.ctx.fillStyle = '#495057';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';

        const maxVolume = Math.max(...this.data.map(d => d.volume));
        const volumeStep = this.calculateNiceStep(maxVolume);
        const numLabels = Math.ceil(maxVolume / volumeStep);

        for (let i = 0; i <= numLabels; i++) {
            const volume = i * volumeStep;
            const x = this.padding.left + chartWidth * (volume / maxVolume);
            if (x <= this.padding.left + chartWidth) {
                this.ctx.fillText(volume.toFixed(0), x, this.padding.top + chartHeight + 20);
            }
        }

        // 绘制Y轴标签
        this.ctx.textAlign = 'right';
        this.ctx.textBaseline = 'middle';

        for (let i = 0; i <= 14; i += 2) {
            const y = this.padding.top + chartHeight * (1 - i / 14);
            this.ctx.fillText(i.toFixed(0), this.padding.left - 10, y);
        }

        // 绘制轴标题
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'top';
        this.ctx.fillText('NaOH体积 (mL)', this.padding.left + chartWidth / 2, this.height - 25);

        this.ctx.save();
        this.ctx.translate(20, this.padding.top + chartHeight / 2);
        this.ctx.rotate(-Math.PI / 2);
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('pH', 0, 0);
        this.ctx.restore();

        this.ctx.restore();
    }

    /**
     * 绘制曲线
     */
    drawCurve(chartWidth, chartHeight) {
        this.ctx.save();

        const maxVolume = Math.max(...this.data.map(d => d.volume));

        // 创建渐变
        const gradient = this.ctx.createLinearGradient(
            this.padding.left,
            this.padding.top,
            this.padding.left,
            this.padding.top + chartHeight
        );
        gradient.addColorStop(0, '#667eea');
        gradient.addColorStop(1, '#764ba2');

        this.ctx.strokeStyle = gradient;
        this.ctx.lineWidth = 3;
        this.ctx.lineJoin = 'round';
        this.ctx.lineCap = 'round';

        this.ctx.beginPath();

        for (let i = 0; i < this.data.length; i++) {
            const point = this.data[i];
            const x = this.padding.left + chartWidth * (point.volume / maxVolume);
            const y = this.padding.top + chartHeight * (1 - point.pH / 14);

            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }

        this.ctx.stroke();

        // 绘制曲线下方的半透明区域
        this.ctx.lineTo(this.padding.left + chartWidth, this.padding.top + chartHeight);
        this.ctx.lineTo(this.padding.left, this.padding.top + chartHeight);
        this.ctx.closePath();

        const fillGradient = this.ctx.createLinearGradient(
            this.padding.left,
            this.padding.top,
            this.padding.left,
            this.padding.top + chartHeight
        );
        fillGradient.addColorStop(0, 'rgba(102, 126, 234, 0.2)');
        fillGradient.addColorStop(1, 'rgba(118, 75, 162, 0.1)');
        this.ctx.fillStyle = fillGradient;
        this.ctx.fill();

        this.ctx.restore();
    }

    /**
     * 绘制等当点标记
     */
    drawEquivalencePoints(chartWidth, chartHeight) {
        if (this.equivalencePoints.length === 0) return;

        this.ctx.save();

        const maxVolume = Math.max(...this.data.map(d => d.volume));

        for (let point of this.equivalencePoints) {
            const x = this.padding.left + chartWidth * (point.volume / maxVolume);
            const y = this.padding.top + chartHeight * (1 - point.pH / 14);

            // 绘制垂直虚线
            this.ctx.strokeStyle = '#dc3545';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([5, 5]);
            this.ctx.beginPath();
            this.ctx.moveTo(x, this.padding.top);
            this.ctx.lineTo(x, this.padding.top + chartHeight);
            this.ctx.stroke();
            this.ctx.setLineDash([]);

            // 绘制等当点圆圈
            this.ctx.fillStyle = '#dc3545';
            this.ctx.beginPath();
            this.ctx.arc(x, y, 6, 0, 2 * Math.PI);
            this.ctx.fill();

            this.ctx.strokeStyle = 'white';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

            // 绘制标签
            this.ctx.fillStyle = '#dc3545';
            this.ctx.font = 'bold 12px Arial';
            this.ctx.textAlign = 'left';
            this.ctx.textBaseline = 'bottom';
            this.ctx.fillText(
                `等当点 (${point.volume.toFixed(2)} mL, pH ${point.pH.toFixed(2)})`,
                x + 10,
                y - 10
            );
        }

        this.ctx.restore();
    }

    /**
     * 绘制图例
     */
    drawLegend() {
        this.ctx.save();

        const legendX = this.padding.left + 20;
        const legendY = this.padding.top + 20;

        // 绘制背景
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.strokeStyle = '#dee2e6';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.roundRect(legendX, legendY, 150, 60, 5);
        this.ctx.fill();
        this.ctx.stroke();

        // 滴定曲线
        this.ctx.strokeStyle = '#667eea';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(legendX + 10, legendY + 20);
        this.ctx.lineTo(legendX + 40, legendY + 20);
        this.ctx.stroke();

        this.ctx.fillStyle = '#495057';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'left';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('滴定曲线', legendX + 50, legendY + 20);

        // 等当点
        this.ctx.fillStyle = '#dc3545';
        this.ctx.beginPath();
        this.ctx.arc(legendX + 25, legendY + 45, 5, 0, 2 * Math.PI);
        this.ctx.fill();

        this.ctx.fillStyle = '#495057';
        this.ctx.fillText('等当点', legendX + 50, legendY + 45);

        this.ctx.restore();
    }

    /**
     * 计算合适的刻度步长
     */
    calculateNiceStep(max) {
        const roughStep = max / 10;
        const magnitude = Math.floor(Math.log10(roughStep));
        const factor = Math.pow(10, magnitude);
        const normalized = roughStep / factor;

        let niceStep;
        if (normalized < 1.5) {
            niceStep = 1;
        } else if (normalized < 3) {
            niceStep = 2;
        } else if (normalized < 7) {
            niceStep = 5;
        } else {
            niceStep = 10;
        }

        return niceStep * factor;
    }

    /**
     * 添加roundRect支持（对于旧浏览器）
     */
    addRoundRectSupport() {
        if (!CanvasRenderingContext2D.prototype.roundRect) {
            CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
                if (w < 2 * r) r = w / 2;
                if (h < 2 * r) r = h / 2;
                this.beginPath();
                this.moveTo(x + r, y);
                this.arcTo(x + w, y, x + w, y + h, r);
                this.arcTo(x + w, y + h, x, y + h, r);
                this.arcTo(x, y + h, x, y, r);
                this.arcTo(x, y, x + w, y, r);
                this.closePath();
                return this;
            };
        }
    }
}

// 初始化时添加roundRect支持
if (typeof CanvasRenderingContext2D !== 'undefined') {
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
            if (w < 2 * r) r = w / 2;
            if (h < 2 * r) r = h / 2;
            this.beginPath();
            this.moveTo(x + r, y);
            this.arcTo(x + w, y, x + w, y + h, r);
            this.arcTo(x + w, y + h, x, y + h, r);
            this.arcTo(x, y + h, x, y, r);
            this.arcTo(x, y, x + w, y, r);
            this.closePath();
            return this;
        };
    }
}

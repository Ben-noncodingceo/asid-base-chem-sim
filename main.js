/**
 * 主程序逻辑
 * 整合计算引擎和图表渲染器，处理用户交互
 */

// 全局变量
let calculator;
let chartRenderer;

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    // 创建计算器和渲染器实例
    calculator = new TitrationCalculator();
    chartRenderer = new ChartRenderer('titrationChart');

    // 绑定事件监听器
    setupEventListeners();

    // 更新酸的描述
    updateAcidDescription();

    // 初始化显示值
    updateDisplayValues();
});

/**
 * 设置事件监听器
 */
function setupEventListeners() {
    // 滑块值变化事件
    document.getElementById('acidConcentration').addEventListener('input', function(e) {
        document.getElementById('acidConcValue').textContent = parseFloat(e.target.value).toFixed(3);
    });

    document.getElementById('acidVolume').addEventListener('input', function(e) {
        document.getElementById('acidVolValue').textContent = parseFloat(e.target.value).toFixed(1);
    });

    document.getElementById('baseConcentration').addEventListener('input', function(e) {
        document.getElementById('baseConcValue').textContent = parseFloat(e.target.value).toFixed(3);
    });

    document.getElementById('maxVolume').addEventListener('input', function(e) {
        document.getElementById('maxVolValue').textContent = parseFloat(e.target.value).toFixed(1);
    });

    // 酸类型变化事件
    document.getElementById('acidType').addEventListener('change', function() {
        updateAcidDescription();
    });

    // 回车键触发计算
    document.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            calculateTitration();
        }
    });
}

/**
 * 更新显示值
 */
function updateDisplayValues() {
    document.getElementById('acidConcValue').textContent =
        parseFloat(document.getElementById('acidConcentration').value).toFixed(3);
    document.getElementById('acidVolValue').textContent =
        parseFloat(document.getElementById('acidVolume').value).toFixed(1);
    document.getElementById('baseConcValue').textContent =
        parseFloat(document.getElementById('baseConcentration').value).toFixed(3);
    document.getElementById('maxVolValue').textContent =
        parseFloat(document.getElementById('maxVolume').value).toFixed(1);
}

/**
 * 更新酸的描述
 */
function updateAcidDescription() {
    const acidType = document.getElementById('acidType').value;
    const acidInfo = calculator.getAcidInfo(acidType);
    const descriptionElement = document.getElementById('acidDescription');

    if (acidInfo) {
        let desc = `<strong>${acidInfo.name} (${acidInfo.formula})</strong><br>${acidInfo.description}`;

        if (acidInfo.pKa && acidInfo.pKa.length > 0) {
            desc += `<br>pKa值: ${acidInfo.pKa.map((pka, i) =>
                `pKa${i + 1} = ${pka.toFixed(2)}`).join(', ')}`;
        }

        descriptionElement.innerHTML = desc;
    }
}

/**
 * 计算滴定曲线
 */
function calculateTitration() {
    // 获取输入参数
    const acidType = document.getElementById('acidType').value;
    const acidConc = parseFloat(document.getElementById('acidConcentration').value);
    const acidVol = parseFloat(document.getElementById('acidVolume').value);
    const baseConc = parseFloat(document.getElementById('baseConcentration').value);
    const maxVolume = parseFloat(document.getElementById('maxVolume').value);

    // 验证输入
    if (isNaN(acidConc) || isNaN(acidVol) || isNaN(baseConc) || isNaN(maxVolume)) {
        alert('请输入有效的数值');
        return;
    }

    if (acidConc <= 0 || acidVol <= 0 || baseConc <= 0 || maxVolume <= 0) {
        alert('所有数值必须大于0');
        return;
    }

    // 显示加载状态
    showLoadingState();

    // 使用setTimeout让UI有时间更新
    setTimeout(() => {
        try {
            // 计算滴定曲线数据
            const curveData = calculator.calculateTitrationCurve(
                acidType,
                acidConc,
                acidVol,
                baseConc,
                maxVolume,
                500
            );

            // 计算等当点
            const equivalencePoint = calculator.calculateEquivalencePoint(
                acidType,
                acidConc,
                acidVol,
                baseConc
            );

            // 计算初始pH
            const initialPH = calculator.calculateInitialPH(acidType, acidConc);

            // 计算半等当点（缓冲容量最大点）
            const halfEquivVolume = equivalencePoint.volume / 2;
            const acidInfo = calculator.getAcidInfo(acidType);

            // 更新信息面板
            updateInfoPanel(equivalencePoint, initialPH, halfEquivVolume, acidInfo);

            // 设置数据并启动动画
            chartRenderer.setData(curveData, [equivalencePoint]);
            chartRenderer.startAnimation();

            // 隐藏加载状态
            hideLoadingState();

        } catch (error) {
            console.error('计算错误:', error);
            alert('计算过程中发生错误: ' + error.message);
            hideLoadingState();
        }
    }, 100);
}

/**
 * 更新信息面板
 */
function updateInfoPanel(equivalencePoint, initialPH, halfEquivVolume, acidInfo) {
    document.getElementById('equivalenceVolume').textContent =
        `${equivalencePoint.volume.toFixed(2)} mL`;
    document.getElementById('equivalencePH').textContent =
        equivalencePoint.pH.toFixed(2);
    document.getElementById('initialPH').textContent =
        initialPH.toFixed(2);

    // 缓冲容量最大点
    let bufferText = `${halfEquivVolume.toFixed(2)} mL`;
    if (acidInfo.pKa && acidInfo.pKa.length > 0) {
        bufferText += ` (pH ≈ ${acidInfo.pKa[0].toFixed(2)})`;
    }
    document.getElementById('bufferPoint').textContent = bufferText;
}

/**
 * 显示加载状态
 */
function showLoadingState() {
    const button = document.querySelector('button');
    button.textContent = '计算中...';
    button.disabled = true;
    button.style.opacity = '0.6';
}

/**
 * 隐藏加载状态
 */
function hideLoadingState() {
    const button = document.querySelector('button');
    button.textContent = '生成滴定曲线';
    button.disabled = false;
    button.style.opacity = '1';
}

/**
 * 导出数据为CSV
 */
function exportToCSV() {
    const acidType = document.getElementById('acidType').value;
    const acidConc = parseFloat(document.getElementById('acidConcentration').value);
    const acidVol = parseFloat(document.getElementById('acidVolume').value);
    const baseConc = parseFloat(document.getElementById('baseConcentration').value);
    const maxVolume = parseFloat(document.getElementById('maxVolume').value);

    const curveData = calculator.calculateTitrationCurve(
        acidType,
        acidConc,
        acidVol,
        baseConc,
        maxVolume,
        500
    );

    // 生成CSV内容
    let csv = 'NaOH体积(mL),pH\n';
    curveData.forEach(point => {
        csv += `${point.volume.toFixed(3)},${point.pH.toFixed(4)}\n`;
    });

    // 创建下载链接
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `titration_curve_${acidType}_${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

/**
 * 打印图表
 */
function printChart() {
    window.print();
}

// 添加快捷键支持
document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + E: 导出CSV
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        exportToCSV();
    }

    // Ctrl/Cmd + P: 打印
    if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        printChart();
    }
});
